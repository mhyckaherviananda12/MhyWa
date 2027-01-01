package engine

import (
	"bytes"
	"context"
	"encoding/base64"
	"encoding/binary"
	"encoding/hex"
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"

	"crypto/aes"
	"crypto/cipher"
	"crypto/hkdf"
	"crypto/hmac"
	"crypto/sha256"

	"go.mau.fi/whatsmeow"
	"go.mau.fi/whatsmeow/proto/waE2E"
	"go.mau.fi/whatsmeow/proto/waHistorySync"
	"go.mau.fi/whatsmeow/proto/waSyncAction"
	"google.golang.org/protobuf/proto"
)

// Koleksi stiker. Isinya favorit dan yang terakhir dipakai dari HP utama, ditambah yang dipakai atau dibuat di sini.
// Berkasnya disimpan di folder sendiri, supaya tidak ikut hilang saat unduhan dihapus.

const (
	stickerFolder = "stiker"
	stickerMost   = 1 << 20
	stickersShown = 400
)

type stickerRow struct {
	Sum   string `json:"sum"`
	File  string `json:"file,omitempty"` // kosong berarti belum diunduh
	Own   bool   `json:"own,omitempty"`  // berkasnya ada di folder stiker
	Chat  string `json:"chat,omitempty"`
	ID    string `json:"id,omitempty"`
	Sound bool   `json:"sound,omitempty"`
	Fav   bool   `json:"fav,omitempty"`
	Find  string `json:"find,omitempty"` // nama paket dan emojinya, untuk dicari
}

func stickerSum(m *waE2E.StickerMessage) string { return hex.EncodeToString(m.GetFileSHA256()) }

// keepSticker mencatat satu stiker. Alamat unduhan yang lebih baru menggantikan yang lama.
func (x *inbox) keepSticker(m *waE2E.StickerMessage, at int64) string {
	sum := stickerSum(m)
	if sum == "" {
		return ""
	}
	raw, err := proto.Marshal(m)
	if err != nil {
		return ""
	}
	x.exec(`INSERT INTO stickers(sum,raw,at) VALUES(?1,?2,?3) ON CONFLICT(sum) DO UPDATE SET raw=?2, at=?3 WHERE ?3>at`, sum, raw, at)
	return sum
}

// favoriteSticker menerima favorit dari HP utama.
func (b *bridge) favoriteSticker(index []string, a *waSyncAction.StickerAction, at int64) {
	if len(index) < 2 || a == nil {
		return
	}
	hash, err := base64.StdEncoding.DecodeString(index[1])
	if err != nil || len(hash) != sha256.Size {
		return
	}
	m := &waE2E.StickerMessage{URL: a.URL, DirectPath: a.DirectPath, MediaKey: a.MediaKey, FileSHA256: hash, FileEncSHA256: a.FileEncSHA256, FileLength: a.FileLength,
		Mimetype: a.Mimetype, Height: a.Height, Width: a.Width, IsLottie: a.IsLottie, IsAvatar: a.IsAvatarSticker, Audio: soundOf(a.Audio)}
	fav := int64(0)
	if a.GetIsFavorite() {
		fav = max(at, 1)
	}
	x := b.view
	x.mu.Lock()
	defer x.mu.Unlock()
	if fav > 0 {
		x.keepSticker(m, at)
	}
	x.exec(`UPDATE stickers SET fav=? WHERE sum=?`, fav, stickerSum(m))
}

func soundOf(a *waSyncAction.StickerAudio) *waE2E.StickerMessage_AudioMessage {
	if a == nil || a.GetDirectPath() == "" {
		return nil
	}
	return &waE2E.StickerMessage_AudioMessage{AudioMessage: &waE2E.AudioMessage{URL: a.URL, DirectPath: a.DirectPath, MediaKey: a.MediaKey, FileSHA256: a.FileSHA256,
		FileEncSHA256: a.FileEncSHA256, FileLength: a.FileLength, Mimetype: a.Mimetype, Seconds: a.Seconds, Waveform: a.Waveform}}
}

// recentStickers menerima stiker yang terakhir dipakai di HP utama.
func (b *bridge) recentStickers(list []*waHistorySync.StickerMetadata) {
	x := b.view
	x.mu.Lock()
	defer x.mu.Unlock()
	for _, s := range list {
		at := s.GetLastStickerSentTS()
		if at > 1<<36 {
			at /= 1000
		}
		sum := x.keepSticker(&waE2E.StickerMessage{URL: s.URL, DirectPath: s.DirectPath, MediaKey: s.MediaKey, FileSHA256: s.FileSHA256, FileEncSHA256: s.FileEncSHA256,
			FileLength: s.FileLength, Mimetype: s.Mimetype, Height: s.Height, Width: s.Width, IsLottie: s.IsLottie, IsAvatar: s.IsAvatarSticker, Audio: soundOf(s.Audio)}, at)
		x.exec(`UPDATE stickers SET used=? WHERE sum=? AND used<?`, max(at, 1), sum, max(at, 1))
	}
}

// stickers menyusun isi panel stiker.
func (x *inbox) stickers() (any, error) {
	list := func(where string) ([]stickerRow, error) {
		out := []stickerRow{}
		rows, err := x.db.Query(`SELECT sum,file,raw,fav,find FROM stickers WHERE `+where+` LIMIT ?`, stickersShown)
		if err != nil {
			return nil, err
		}
		defer rows.Close()
		for rows.Next() {
			s, m := stickerRow{Own: true}, &waE2E.StickerMessage{}
			var raw []byte
			var fav int64
			if rows.Scan(&s.Sum, &s.File, &raw, &fav, &s.Find) != nil || proto.Unmarshal(raw, m) != nil || m.GetIsLottie() {
				continue
			}
			s.Fav, s.Sound = fav > 0, m.GetAudioMessage() != nil
			s.Find = strings.TrimSpace(s.Find + " " + m.GetEmojis())
			if s.File != "" && !x.hasSticker(s.File) {
				s.File = ""
			}
			out = append(out, s)
		}
		return out, rows.Err()
	}
	recent, err := list(`used>0 ORDER BY used DESC`)
	if err != nil {
		return nil, err
	}
	favs, err := list(`fav>0 ORDER BY fav DESC`)
	if err != nil {
		return nil, err
	}
	loved := map[string]bool{}
	for _, s := range favs {
		loved[s.Sum] = true
	}
	chat, had := []stickerRow{}, map[string]bool{}
	rows, err := x.db.Query(`SELECT chat,id,file,raw FROM msgs WHERE kind='stiker' AND file<>'' AND del=0 AND raw IS NOT NULL ORDER BY at DESC, n DESC LIMIT 800`)
	if err != nil {
		return nil, err
	}
	for rows.Next() && len(chat) < stickersShown {
		var s stickerRow
		var raw []byte
		m := &waE2E.Message{}
		if rows.Scan(&s.Chat, &s.ID, &s.File, &raw) != nil || proto.Unmarshal(raw, m) != nil {
			continue
		}
		if s.Sum = stickerSum(m.GetStickerMessage()); s.Sum == "" || had[s.Sum] {
			continue
		}
		had[s.Sum] = true
		s.Fav, s.Sound, s.Find = loved[s.Sum], m.GetStickerMessage().GetAudioMessage() != nil, m.GetStickerMessage().GetEmojis()
		chat = append(chat, s)
	}
	rows.Close()
	gifs := []stickerRow{}
	if rows, err := x.db.Query(`SELECT chat,id,file,text FROM msgs WHERE kind='gif' AND file<>'' AND del=0 AND chat<>? ORDER BY at DESC, n DESC LIMIT 60`, statusRoom); err == nil {
		for rows.Next() {
			var s stickerRow
			if rows.Scan(&s.Chat, &s.ID, &s.File, &s.Find) == nil {
				s.Sum = s.File
				gifs = append(gifs, s)
			}
		}
		rows.Close()
	}
	return map[string]any{"recent": recent, "fav": favs, "chat": chat, "gif": gifs}, nil
}

func (x *inbox) hasSticker(file string) bool {
	_, err := os.Stat(filepath.Join(x.dir, stickerFolder, filepath.Base(file)))
	return err == nil
}

// stickerFor mencari stiker di koleksi. Yang baru ada di chat disalin dulu ke koleksi.
func (b *bridge) stickerFor(a chatArgs) (*waE2E.StickerMessage, string, error) {
	x := b.view
	var raw []byte
	var file string
	if x.db.QueryRow(`SELECT raw,file FROM stickers WHERE sum=?`, a.ID).Scan(&raw, &file) != nil {
		s, err := x.find(a.From, a.Of)
		if err != nil {
			return nil, "", userError("Stikernya sudah tidak ada.")
		}
		m := s.message().GetStickerMessage()
		if m == nil || stickerSum(m) != a.ID {
			return nil, "", userError("Stikernya sudah tidak ada.")
		}
		data, _ := os.ReadFile(filepath.Join(x.dir, "media", filepath.Base(s.File)))
		x.mu.Lock()
		x.keepSticker(m, s.At)
		x.mu.Unlock()
		if len(data) > 0 {
			if file, err = x.saveSticker(a.ID, data); err != nil {
				return nil, "", err
			}
		}
		return m, file, nil
	}
	m := &waE2E.StickerMessage{}
	if err := proto.Unmarshal(raw, m); err != nil {
		return nil, "", err
	}
	if file != "" && !x.hasSticker(file) {
		file = ""
	}
	return m, file, nil
}

func (x *inbox) saveSticker(sum string, data []byte) (string, error) {
	folder := filepath.Join(x.dir, stickerFolder)
	if err := os.MkdirAll(folder, 0o700); err != nil {
		return "", err
	}
	name := sum[:32] + ".webp"
	if err := os.WriteFile(filepath.Join(folder, name+".part"), data, 0o600); err != nil {
		return "", err
	}
	if err := os.Rename(filepath.Join(folder, name+".part"), filepath.Join(folder, name)); err != nil {
		return "", err
	}
	pack, _ := webpInfo(data)
	x.mu.Lock()
	defer x.mu.Unlock()
	x.exec(`UPDATE stickers SET file=?, find=? WHERE sum=?`, name, pack, sum)
	return name, nil
}

var stickerLocks sync.Map

// stickerFile mengunduh satu stiker saat terlihat di panel.
func (b *bridge) stickerFile(ctx context.Context, a chatArgs) (any, error) {
	lock, _ := stickerLocks.LoadOrStore(a.ID, &sync.Mutex{})
	lock.(*sync.Mutex).Lock()
	defer func() { lock.(*sync.Mutex).Unlock(); stickerLocks.Delete(a.ID) }()
	m, file, err := b.stickerFor(a)
	if err != nil {
		return nil, err
	}
	if file == "" {
		data, err := b.pull(ctx, m)
		if err != nil {
			return nil, userError("Stikernya sudah tidak ada di server WhatsApp.")
		}
		if file, err = b.view.saveSticker(a.ID, data); err != nil {
			return nil, err
		}
	}
	return map[string]any{"file": file}, nil
}

// pull mengunduh media ke ingatan, dipakai untuk berkas kecil.
func (b *bridge) pull(ctx context.Context, m whatsmeow.DownloadableMessage) ([]byte, error) {
	if m.GetDirectPath() == "" || b.line.fetch == nil {
		return nil, errors.New("tidak ada alamatnya")
	}
	ctx, cancel := context.WithTimeout(ctx, time.Minute)
	defer cancel()
	f, err := os.CreateTemp(b.view.dir, "stiker")
	if err != nil {
		return nil, err
	}
	defer func() { f.Close(); os.Remove(f.Name()) }()
	if err := b.line.fetch(ctx, m, f); err != nil {
		return nil, err
	}
	return os.ReadFile(f.Name())
}

// stickerSound mengunduh suara stiker, dari koleksi atau dari satu pesan.
func (b *bridge) stickerSound(ctx context.Context, a chatArgs) (any, error) {
	m := &waE2E.StickerMessage{}
	if a.Chat != "" {
		s, err := b.view.find(a.Chat, a.ID)
		if err != nil {
			return nil, err
		}
		m = s.message().GetStickerMessage()
	} else {
		var err error
		if m, _, err = b.stickerFor(a); err != nil {
			return nil, err
		}
	}
	v := m.GetAudioMessage()
	if v == nil {
		return nil, userError("Stiker ini tidak bersuara.")
	}
	name := mediaName("suara stiker "+hex.EncodeToString(v.GetFileSHA256()), v.GetMimetype(), "")
	path := filepath.Join(b.view.dir, "media", name)
	if _, err := os.Stat(path); err == nil {
		return map[string]any{"file": name}, nil
	}
	data, err := b.pull(ctx, v)
	if err != nil {
		return nil, userError("Suara stikernya sudah tidak ada di server WhatsApp.")
	}
	if err := os.MkdirAll(filepath.Dir(path), 0o700); err != nil {
		return nil, err
	}
	return map[string]any{"file": name}, os.WriteFile(path, data, 0o600)
}

// sendSticker mengirim stiker dari koleksi. Berkasnya diunggah lagi supaya alamatnya pasti masih berlaku.
func (b *bridge) sendSticker(ctx context.Context, a chatArgs) (any, error) {
	m, _, err := b.stickerFor(a)
	if err != nil {
		return nil, err
	}
	got, err := b.stickerFile(ctx, a)
	if err != nil {
		return nil, err
	}
	data, err := os.ReadFile(filepath.Join(b.view.dir, stickerFolder, got.(map[string]any)["file"].(string)))
	if err != nil {
		return nil, err
	}
	up, err := b.upload(ctx, data, whatsmeow.MediaImage)
	if err != nil {
		return nil, err
	}
	m = proto.Clone(m).(*waE2E.StickerMessage)
	_, moving := webpInfo(data)
	box := &waE2E.Message{StickerMessage: m}
	renew(box, up)
	m.Mimetype, m.FileLength, m.IsAnimated, m.PngThumbnail = proto.String("image/webp"), proto.Uint64(uint64(len(data))), proto.Bool(moving), nil
	m.StickerSentTS = proto.Int64(b.now().UnixMilli())
	if v := m.GetAudioMessage(); v != nil {
		if sound, err := b.pull(ctx, v); err == nil {
			if up, err := b.upload(ctx, sound, whatsmeow.MediaAudio); err == nil {
				renew(&waE2E.Message{AudioMessage: v}, up)
				v.StreamingSidecar = audioSidecar(sound, up.MediaKey, up.FileEncSHA256)
			}
		}
	}
	if m.ContextInfo, err = b.quoting(a); err != nil {
		return nil, err
	}
	sent, err := b.deliverChat(ctx, a.Chat, box)
	if err != nil {
		return nil, err
	}
	b.view.keep(a.Chat, sent.ID, "image/webp", "", data)
	b.view.mu.Lock()
	b.view.exec(`UPDATE stickers SET used=? WHERE sum=?`, b.now().Unix(), a.ID)
	b.view.mu.Unlock()
	return sent, nil
}

// favSticker menandai favorit di aplikasi ini. HP utama tidak ikut berubah.
func (b *bridge) favSticker(a chatArgs) error {
	if _, _, err := b.stickerFor(a); err != nil {
		return err
	}
	fav := int64(0)
	if a.On {
		fav = b.now().Unix()
	}
	b.view.mu.Lock()
	defer b.view.mu.Unlock()
	b.view.exec(`UPDATE stickers SET fav=? WHERE sum=?`, fav, a.ID)
	return nil
}

// makeSticker memasukkan gambar WebP yang dibuat halaman ke koleksi.
func (b *bridge) makeSticker(a chatArgs) (any, error) {
	path := filepath.Join(b.view.dir, "kirim", filepath.Base(a.File))
	defer os.Remove(path)
	data, err := os.ReadFile(path)
	if err != nil {
		return nil, userError("Gambarnya tidak ditemukan. Pilih lagi ya.")
	}
	if len(data) > stickerMost || len(data) < 16 || string(data[:4]) != "RIFF" || string(data[8:12]) != "WEBP" {
		return nil, userError("Gambarnya tidak bisa dijadikan stiker.")
	}
	hash := sha256.Sum256(data)
	m := &waE2E.StickerMessage{FileSHA256: hash[:], FileLength: proto.Uint64(uint64(len(data))), Mimetype: proto.String("image/webp"), Width: proto.Uint32(512), Height: proto.Uint32(512)}
	b.view.mu.Lock()
	sum := b.view.keepSticker(m, b.now().Unix())
	b.view.exec(`UPDATE stickers SET fav=? WHERE sum=?`, b.now().Unix(), sum)
	b.view.mu.Unlock()
	file, err := b.view.saveSticker(sum, data)
	return stickerRow{Sum: sum, File: file, Own: true, Fav: true}, err
}

// webpInfo membaca nama paket stiker dan apakah gambarnya bergerak.
func webpInfo(data []byte) (pack string, moving bool) {
	if len(data) < 16 || string(data[:4]) != "RIFF" {
		return "", false
	}
	for i := 12; i+8 <= len(data); {
		n := int(binary.LittleEndian.Uint32(data[i+4:]))
		end := i + 8 + n
		if n < 0 || end > len(data) {
			break
		}
		body := data[i+8 : end]
		switch string(data[i : i+4]) {
		case "VP8X":
			moving = len(body) > 0 && body[0]&2 != 0
		case "EXIF":
			if from, to := bytes.IndexByte(body, '{'), bytes.LastIndexByte(body, '}'); from >= 0 && to > from {
				var info struct {
					Pack   string   `json:"sticker-pack-name"`
					By     string   `json:"sticker-pack-publisher"`
					Emojis []string `json:"emojis"`
				}
				if json.Unmarshal(body[from:to+1], &info) == nil {
					pack = clip(strings.TrimSpace(info.Pack+" "+info.By+" "+strings.Join(info.Emojis, "")), 200)
				}
			}
		}
		i = end + n%2
	}
	return pack, moving
}

// audioSidecar membuat penanda tiap 64 KiB berkas terenkripsi, supaya suaranya bisa langsung diputar.
// Kosong bila hasilnya tidak cocok dengan berkas yang diunggah.
func audioSidecar(data, mediaKey, encSHA []byte) []byte {
	const size = 64 * 1024
	keys, err := hkdf.Key(sha256.New, mediaKey, nil, string(whatsmeow.MediaAudio), 112)
	if err != nil {
		return nil
	}
	iv, cipherKey, macKey := keys[:16], keys[16:48], keys[48:80]
	block, err := aes.NewCipher(cipherKey)
	if err != nil {
		return nil
	}
	pad := aes.BlockSize - len(data)%aes.BlockSize
	enc := append(append([]byte{}, data...), bytes.Repeat([]byte{byte(pad)}, pad)...)
	cipher.NewCBCEncrypter(block, iv).CryptBlocks(enc, enc)
	sign := func(p []byte) []byte {
		h := hmac.New(sha256.New, macKey)
		h.Write(p)
		return h.Sum(nil)[:10]
	}
	file := append(append([]byte{}, iv...), enc...)
	file = append(file, sign(file)...)
	if sum := sha256.Sum256(file[16:]); !hmac.Equal(sum[:], encSHA) {
		return nil
	}
	var out []byte
	for i := 0; i < len(file)-16; i += size {
		out = append(out, sign(file[i:min(len(file), i+size+16)])...)
	}
	return out
}

// learnStickers mengambil favorit dari HP utama sekali, untuk yang sudah tertaut sebelum panel stiker ada.
func (b *bridge) learnStickers() {
	x := b.view
	if b.line.resync == nil || x.meta("stiker") != "" {
		return
	}
	if err := b.line.resync(); err != nil {
		logs.add("Stiker favorit gagal diminta, dicoba lagi nanti, " + err.Error())
		return
	}
	x.setMeta("stiker", "1")
}
