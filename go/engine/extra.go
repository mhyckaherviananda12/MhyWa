package engine

import (
	"bytes"
	"context"
	"encoding/binary"
	"encoding/json"
	"math"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"time"

	"go.mau.fi/whatsmeow"
	"go.mau.fi/whatsmeow/proto/waE2E"
	"go.mau.fi/whatsmeow/proto/waSyncAction"
	"go.mau.fi/whatsmeow/types"
	"google.golang.org/protobuf/proto"
)

// Pelengkap tampilan chat, yaitu pesan suara, penerusan, stiker, panggilan, anggota grup, komunitas, bintang, dan favorit.

const (
	voiceRate   = 16000 // laju rekaman dari aplikasi, 16 bit mono
	refsFresh   = 7 * 24 * time.Hour
	membersKept = 60
	stickersMax = 80
)

/* ---------- Pesan suara ---------- */

// waveform membuat 64 batang gelombang untuk pesan suara.
func waveform(pcm []byte) []byte {
	n := len(pcm) / 2
	out := make([]byte, 64)
	if n < 64 {
		return out
	}
	vals := make([]float64, 64)
	top := 1.0
	for i := range vals {
		from, to := i*n/64, (i+1)*n/64
		sum := 0.0
		for j := from; j < to; j++ {
			sum += math.Abs(float64(int16(binary.LittleEndian.Uint16(pcm[j*2:]))))
		}
		vals[i] = sum / float64(to-from)
		top = math.Max(top, vals[i])
	}
	for i := range out {
		out[i] = byte(vals[i] / top * 100)
	}
	return out
}

func wavFile(pcm []byte, rate int) []byte {
	var w bytes.Buffer
	le := binary.LittleEndian
	w.WriteString("RIFF")
	_ = binary.Write(&w, le, uint32(36+len(pcm)))
	w.WriteString("WAVEfmt ")
	for _, v := range []any{uint32(16), uint16(1), uint16(1), uint32(rate), uint32(rate * 2), uint16(2), uint16(16)} {
		_ = binary.Write(&w, le, v)
	}
	w.WriteString("data")
	_ = binary.Write(&w, le, uint32(len(pcm)))
	w.Write(pcm)
	return w.Bytes()
}

// chatSendVoice mengirim rekaman sebagai pesan suara Opus, atau berkas WAV bila HP tidak bisa membuat Opus.
func (b *bridge) chatSendVoice(ctx context.Context, a chatArgs) (any, error) {
	path := filepath.Join(b.view.dir, "kirim", filepath.Base(a.File))
	defer os.Remove(path)
	pcm, err := os.ReadFile(path)
	if err != nil {
		return nil, userError("Rekamannya tidak ditemukan. Rekam lagi ya.")
	}
	if len(pcm) < voiceRate { // kurang dari setengah detik
		return nil, userError("Rekamannya terlalu pendek.")
	}
	ci, err := b.quoting(a)
	if err != nil {
		return nil, err
	}
	mime, ptt := "audio/ogg; codecs=opus", true
	data, err := opusVoice(b.host, pcm, voiceRate)
	if err != nil || len(data) == 0 {
		if err != nil {
			logs.add("Opus tidak tersedia, " + err.Error())
		}
		data, mime, ptt = wavFile(pcm, voiceRate), "audio/wav", false
	}
	up, err := b.upload(ctx, data, whatsmeow.MediaAudio)
	if err != nil {
		return nil, err
	}
	m := &waE2E.AudioMessage{URL: proto.String(up.URL), DirectPath: proto.String(up.DirectPath), MediaKey: up.MediaKey, FileEncSHA256: up.FileEncSHA256, FileSHA256: up.FileSHA256,
		FileLength: proto.Uint64(uint64(len(data))), Mimetype: proto.String(mime), PTT: proto.Bool(ptt), ContextInfo: ci,
		Seconds: proto.Uint32(uint32(math.Ceil(float64(len(pcm)) / 2 / voiceRate)))}
	if ptt {
		m.Waveform = waveform(pcm)
	}
	sent, err := b.deliverChat(ctx, a.Chat, &waE2E.Message{AudioMessage: m})
	if err == nil {
		b.view.keep(a.Chat, sent.ID, mime, "", data)
	}
	return sent, err
}

/* ---------- Meneruskan ---------- */

var forwardKinds = map[string]whatsmeow.MediaType{"foto": whatsmeow.MediaImage, "video": whatsmeow.MediaVideo, "gif": whatsmeow.MediaVideo, "suara": whatsmeow.MediaAudio,
	"audio": whatsmeow.MediaAudio, "berkas": whatsmeow.MediaDocument, "stiker": whatsmeow.MediaImage}

// chatForward mengirim ulang satu pesan ke obrolan lain. Medianya tidak diunggah lagi selama masih ada di server.
func (b *bridge) chatForward(ctx context.Context, a chatArgs) (any, error) {
	x := b.view
	s, err := x.find(a.Chat, a.ID)
	if err != nil {
		return nil, err
	}
	media, isMedia := forwardKinds[s.Kind]
	if s.Del > 0 || a.Chat == statusRoom || !isMedia && s.Kind != "teks" {
		return nil, userError("Pesan ini tidak bisa diteruskan.")
	}
	ci, err := b.quoting(chatArgs{Chat: a.To})
	if err != nil {
		return nil, err
	}
	if !a.Plain {
		if ci == nil {
			ci = &waE2E.ContextInfo{}
		}
		ci.IsForwarded, ci.ForwardingScore = proto.Bool(true), proto.Uint32(1)
	}
	if !isMedia {
		return b.deliverChat(ctx, a.To, &waE2E.Message{ExtendedTextMessage: &waE2E.ExtendedTextMessage{Text: proto.String(s.Text), ContextInfo: ci}})
	}
	var data []byte
	if s.File != "" {
		data, _ = os.ReadFile(filepath.Join(x.dir, "media", filepath.Base(s.File)))
	}
	m := s.message()
	if b.now().Sub(time.Unix(s.At, 0)) > refsFresh {
		// Alamat lama bisa sudah kedaluwarsa bagi penerimanya.
		if data == nil {
			if _, err := b.chatDownload(ctx, a.Chat, a.ID); err != nil {
				return nil, err
			}
			if s, err = x.find(a.Chat, a.ID); err != nil {
				return nil, err
			}
			if data, err = os.ReadFile(filepath.Join(x.dir, "media", filepath.Base(s.File))); err != nil {
				return nil, err
			}
		}
		up, err := b.upload(ctx, data, media)
		if err != nil {
			return nil, err
		}
		renew(m, up)
	}
	var caption *string
	if s.Text != "" {
		caption = proto.String(s.Text)
	}
	thumb := []byte(nil)
	_ = x.db.QueryRow(`SELECT thumb FROM msgs WHERE chat=? AND id=?`, a.Chat, a.ID).Scan(&thumb)
	switch {
	case m.ImageMessage != nil:
		m.ImageMessage.Caption, m.ImageMessage.JPEGThumbnail, m.ImageMessage.ContextInfo = caption, thumb, ci
	case m.VideoMessage != nil:
		m.VideoMessage.Caption, m.VideoMessage.JPEGThumbnail, m.VideoMessage.ContextInfo = caption, thumb, ci
	case m.AudioMessage != nil:
		m.AudioMessage.ContextInfo = ci
	case m.DocumentMessage != nil:
		m.DocumentMessage.Caption, m.DocumentMessage.JPEGThumbnail, m.DocumentMessage.ContextInfo = caption, thumb, ci
	case m.StickerMessage != nil:
		m.StickerMessage.ContextInfo = ci
	default:
		return nil, userError("Pesan ini tidak bisa diteruskan.")
	}
	sent, err := b.deliverChat(ctx, a.To, m)
	if err == nil && data != nil {
		x.keep(a.To, sent.ID, s.Mime, s.Name, data)
	}
	return sent, err
}

// renew mengganti alamat media dengan hasil unggahan baru.
func renew(m *waE2E.Message, up whatsmeow.UploadResponse) {
	u, p := proto.String(up.URL), proto.String(up.DirectPath)
	switch {
	case m.ImageMessage != nil:
		v := m.ImageMessage
		v.URL, v.DirectPath, v.MediaKey, v.FileEncSHA256, v.FileSHA256, v.MediaKeyTimestamp = u, p, up.MediaKey, up.FileEncSHA256, up.FileSHA256, nil
	case m.VideoMessage != nil:
		v := m.VideoMessage
		v.URL, v.DirectPath, v.MediaKey, v.FileEncSHA256, v.FileSHA256, v.MediaKeyTimestamp, v.StreamingSidecar = u, p, up.MediaKey, up.FileEncSHA256, up.FileSHA256, nil, nil
	case m.AudioMessage != nil:
		v := m.AudioMessage
		v.URL, v.DirectPath, v.MediaKey, v.FileEncSHA256, v.FileSHA256, v.MediaKeyTimestamp, v.StreamingSidecar = u, p, up.MediaKey, up.FileEncSHA256, up.FileSHA256, nil, nil
	case m.DocumentMessage != nil:
		v := m.DocumentMessage
		v.URL, v.DirectPath, v.MediaKey, v.FileEncSHA256, v.FileSHA256, v.MediaKeyTimestamp = u, p, up.MediaKey, up.FileEncSHA256, up.FileSHA256, nil
	case m.StickerMessage != nil:
		v := m.StickerMessage
		v.URL, v.DirectPath, v.MediaKey, v.FileEncSHA256, v.FileSHA256, v.MediaKeyTimestamp = u, p, up.MediaKey, up.FileEncSHA256, up.FileSHA256, nil
	}
}

/* ---------- Stiker ---------- */

type stickerRow struct {
	Chat string `json:"chat"`
	ID   string `json:"id"`
	File string `json:"file"`
}

// stickers adalah stiker yang sudah diunduh, terbaru lebih dulu dan tanpa kembaran.
func (x *inbox) stickers() (any, error) {
	rows, err := x.db.Query(`SELECT chat,id,file,raw FROM msgs WHERE kind='stiker' AND file<>'' AND del=0 AND raw IS NOT NULL ORDER BY at DESC, n DESC LIMIT 600`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out, had := []stickerRow{}, map[string]bool{}
	for rows.Next() && len(out) < stickersMax {
		var s stickerRow
		var raw []byte
		m := &waE2E.Message{}
		if rows.Scan(&s.Chat, &s.ID, &s.File, &raw) != nil || proto.Unmarshal(raw, m) != nil {
			continue
		}
		if sum := string(m.GetStickerMessage().GetFileSHA256()); !had[sum] || sum == "" {
			had[sum] = true
			out = append(out, s)
		}
	}
	return map[string]any{"stickers": out}, rows.Err()
}

/* ---------- Panggilan ---------- */

type callRow struct {
	Chat  string `json:"chat"`
	Name  string `json:"name"`
	Group bool   `json:"group,omitempty"`
	Mine  bool   `json:"mine,omitempty"`
	At    int64  `json:"at"`
	Text  string `json:"text"`
	Note  string `json:"note,omitempty"` // tak terjawab atau ditolak
	ID    string `json:"id"`
}

func (x *inbox) calls() (any, error) {
	rows, err := x.db.Query(`SELECT m.chat,c.name,m.mine,m.at,m.text,m.name,m.id FROM msgs m JOIN chats c ON c.jid=m.chat WHERE m.kind='panggilan' ORDER BY m.at DESC, m.n DESC LIMIT 200`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []callRow{}
	for rows.Next() {
		var c callRow
		if err := rows.Scan(&c.Chat, &c.Name, &c.Mine, &c.At, &c.Text, &c.Note, &c.ID); err != nil {
			return nil, err
		}
		c.Group = strings.HasSuffix(c.Chat, "@"+types.GroupServer)
		if c.Name == "" {
			c.Name = roomName(c.Chat)
		}
		out = append(out, c)
	}
	return map[string]any{"calls": out}, rows.Err()
}

// callLog mencatat panggilan lama yang ikut dikirim HP utama saat baru ditautkan.
func (b *bridge) callLog(c *waSyncAction.CallLogRecord) {
	at := c.GetStartTime()
	if at > 1e11 { // milidetik
		at /= 1000
	}
	if at <= 0 || c.GetCallID() == "" || c.GetCallType() != waSyncAction.CallLogRecord_REGULAR {
		return
	}
	from, _ := types.ParseJID(c.GetCallCreatorJID())
	mine := !c.GetIsIncoming()
	chat := from
	if mine {
		from, _ = b.ownIDs()
		chat = types.EmptyJID
		for _, p := range c.GetParticipants() {
			if j, err := types.ParseJID(p.GetUserJID()); err == nil && !b.isMe(j) {
				chat = j
				break
			}
		}
	}
	info := types.MessageInfo{ID: "panggilan-" + c.GetCallID(), Timestamp: time.Unix(at, 0), MessageSource: types.MessageSource{Chat: chat.ToNonAD(), Sender: from.ToNonAD(), IsFromMe: mine}}
	if g, err := types.ParseJID(c.GetGroupJID()); err == nil && g.User != "" {
		info.Chat, info.IsGroup = g, true
	}
	if info.Chat.User == "" {
		return
	}
	e := slip{kind: "panggilan", text: "Telepon suara"}
	if c.GetIsVideo() {
		e.text = "Telepon video"
	}
	switch c.GetCallResult() {
	case waSyncAction.CallLogRecord_MISSED, waSyncAction.CallLogRecord_CANCELLED, waSyncAction.CallLogRecord_UNAVAILABLE, waSyncAction.CallLogRecord_ABANDONED:
		e.name = "Tak terjawab"
	case waSyncAction.CallLogRecord_REJECTED:
		e.name = "Ditolak"
	}
	if room := b.roomKey(info); room != "" {
		b.put(room, info, &waE2E.Message{}, e, false)
	}
}

/* ---------- Anggota grup dan tanda dibaca ---------- */

// setMembers menyimpan sebagian anggota grup untuk ditulis di bawah namanya.
func (x *inbox) setMembers(g *types.GroupInfo) {
	var ids []string
	for i, p := range g.Participants {
		if i == membersKept {
			break
		}
		j := p.PhoneNumber
		if j.User == "" {
			j = p.JID
		}
		ids = append(ids, j.ToNonAD().String())
	}
	if len(ids) == 0 {
		return
	}
	data, _ := json.Marshal(ids)
	x.mu.Lock()
	defer x.mu.Unlock()
	x.exec(`UPDATE chats SET members=?, size=? WHERE jid=?`, string(data), max(g.ParticipantCount, len(g.Participants)), g.JID.ToNonAD().String())
}

// about mengembalikan nama anggota grup. Namanya dicari saat itu juga, karena kontak sering menyusul sesudah grupnya.
func (b *bridge) about(room string, online bool) (any, error) {
	j, err := types.ParseJID(room)
	if err != nil || j.Server != types.GroupServer {
		return map[string]any{}, nil
	}
	var saved string
	var size int
	read := func() { _ = b.view.db.QueryRow(`SELECT members,size FROM chats WHERE jid=?`, room).Scan(&saved, &size) }
	if read(); saved == "" && online && b.line.group != nil {
		if g, err := b.line.group(j); err == nil {
			b.view.setMembers(g)
			read()
		}
	}
	var ids, named, numbers []string
	_ = json.Unmarshal([]byte(saved), &ids)
	self := false
	for _, id := range ids {
		m, err := types.ParseJID(id)
		if err != nil {
			continue
		}
		switch name := b.memberName(m, ""); {
		case b.isMe(m):
			self = true
		case name == "Tanpa nama":
		case strings.HasPrefix(name, "+") || strings.HasPrefix(name, "~"):
			numbers = append(numbers, name)
		default:
			named = append(named, name)
		}
	}
	sort.Strings(named)
	sort.Strings(numbers)
	names := append(named, numbers...)
	if self {
		names = append(names, "Anda")
	}
	return map[string]any{"members": strings.Join(names, ", "), "size": size}, nil
}

func (x *inbox) readAll(b *bridge) error {
	rows, err := x.db.Query(`SELECT jid FROM chats WHERE unread>0 AND jid<>?`, statusRoom)
	if err != nil {
		return err
	}
	var rooms []string
	for rows.Next() {
		var r string
		if rows.Scan(&r) == nil {
			rooms = append(rooms, r)
		}
	}
	rows.Close()
	for _, r := range rooms {
		x.open(r, "", b)
	}
	return nil
}

/* ---------- Komunitas ---------- */

func (x *inbox) isCommunity(j types.JID) bool {
	var yes int
	return j.Server == types.GroupServer && x.db.QueryRow(`SELECT 1 FROM communities WHERE jid=?`, j.ToNonAD().String()).Scan(&yes) == nil
}

func (x *inbox) communities() map[string]string {
	out := map[string]string{}
	rows, err := x.db.Query(`SELECT jid,name FROM communities`)
	if err != nil {
		return out
	}
	defer rows.Close()
	for rows.Next() {
		var id, name string
		if rows.Scan(&id, &name) == nil {
			out[id] = name
		}
	}
	return out
}

// setCommunity mencatat nama komunitas dari induknya, atau dari grup pengumumannya yang namanya sama.
func (x *inbox) setCommunity(g *types.GroupInfo) {
	id := g.JID
	if !g.IsParent {
		if !g.IsDefaultSubGroup || g.LinkedParentJID.User == "" {
			return
		}
		id = g.LinkedParentJID
	}
	if g.Name == "" {
		return
	}
	x.mu.Lock()
	defer x.mu.Unlock()
	x.exec(`INSERT OR REPLACE INTO communities(jid,name) VALUES(?,?)`, id.ToNonAD().String(), clip(strings.Join(strings.Fields(g.Name), " "), 100))
	x.version.Add(1)
}

func (x *inbox) setParent(g *types.GroupInfo) {
	parent := ""
	if g.LinkedParentJID.User != "" {
		parent = g.LinkedParentJID.ToNonAD().String()
	}
	x.mu.Lock()
	defer x.mu.Unlock()
	x.exec(`UPDATE chats SET parent=?, news=? WHERE jid=?`, parent, flagInt(g.IsDefaultSubGroup), g.JID.ToNonAD().String())
}

/* ---------- Bintang dan favorit ---------- */

func (x *inbox) setStar(room, id string, on bool) {
	if room == "" || id == "" {
		return
	}
	x.mu.Lock()
	defer x.mu.Unlock()
	if on {
		x.exec(`INSERT OR IGNORE INTO stars(chat,id) VALUES(?,?)`, room, id)
	} else {
		x.exec(`DELETE FROM stars WHERE chat=? AND id=?`, room, id)
	}
	x.changed(room)
}

// chatStar memberi atau mencabut bintang, di sini dan di HP utama.
func (b *bridge) chatStar(a chatArgs) error {
	s, err := b.view.find(a.Chat, a.ID)
	if err != nil {
		return err
	}
	to, err := b.view.address(a.Chat)
	if err != nil {
		return err
	}
	who, err := types.ParseJID(s.Sender)
	if err != nil {
		return err
	}
	if s.Mine || who.User == "" {
		who = to // pustakanya menulis nol untuk pengirim yang sama dengan obrolannya
	}
	if b.line.star == nil {
		return errOffline
	}
	if err := b.line.star(to, who, s.ID, s.Mine, a.On); err != nil {
		logs.add("Bintang gagal dikirim, " + err.Error())
		return userError("Bintangnya gagal disimpan, coba lagi.")
	}
	b.view.setStar(a.Chat, s.ID, a.On)
	return nil
}

type starRow struct {
	Chat  string `json:"chat"`
	Name  string `json:"name"`
	Group bool   `json:"group,omitempty"`
	Msg   msgRow `json:"msg"`
}

func (x *inbox) starred() (any, error) {
	rows, err := x.db.Query(`SELECT ` + msgColumns + ` FROM msgs WHERE EXISTS(SELECT 1 FROM stars WHERE stars.chat=msgs.chat AND stars.id=msgs.id) ORDER BY at DESC, n DESC LIMIT 200`)
	if err != nil {
		return nil, err
	}
	out := []starRow{}
	for rows.Next() {
		m, err := scanMsg(rows)
		if err != nil {
			rows.Close()
			return nil, err
		}
		m.Thumb, m.Wave = "", ""
		out = append(out, starRow{Msg: m})
	}
	rows.Close()
	for i := range out {
		c := &out[i]
		_ = x.db.QueryRow(`SELECT chat, IFNULL((SELECT name FROM chats WHERE jid=msgs.chat),'') FROM msgs WHERE n=?`, c.Msg.N).Scan(&c.Chat, &c.Name)
		if c.Group = strings.HasSuffix(c.Chat, "@"+types.GroupServer); c.Name == "" {
			c.Name = roomName(c.Chat)
		}
		c.Msg.Text = short(slip{kind: c.Msg.Kind, text: c.Msg.Text, name: c.Msg.Name}, 240)
	}
	return map[string]any{"starred": out}, nil
}

// setFav menandai favorit di aplikasi ini saja.
func (x *inbox) setFav(room string, on bool) {
	x.mu.Lock()
	defer x.mu.Unlock()
	if on {
		x.exec(`INSERT OR IGNORE INTO favs(chat,own) VALUES(?,1)`, room)
	} else {
		x.exec(`DELETE FROM favs WHERE chat=?`, room)
	}
	x.version.Add(1)
}

// favorites mengganti daftar favorit dengan yang dikirim HP utama. Yang ditambah di aplikasi ini tetap ada.
func (b *bridge) favorites(list []*waSyncAction.FavoritesAction_Favorite) {
	x := b.view
	var rooms []string
	for _, f := range list {
		if j, err := types.ParseJID(f.GetID()); err == nil && j.User != "" {
			if room := b.roomKey(types.MessageInfo{MessageSource: types.MessageSource{Chat: j}}); room != "" {
				rooms = append(rooms, room)
			}
		}
	}
	x.mu.Lock()
	defer x.mu.Unlock()
	x.exec(`DELETE FROM favs WHERE own=0`)
	for _, r := range rooms {
		x.exec(`INSERT OR IGNORE INTO favs(chat,own) VALUES(?,0)`, r)
	}
	x.version.Add(1)
}

/* ---------- Halaman Anda ---------- */

// refill meminta lagi pesan lama untuk chat yang isinya masih sedikit.
func (b *bridge) refill() any {
	b.view.setMeta("filled", "")
	busy := b.filling.Load()
	go b.prime()
	return map[string]any{"busy": busy}
}

// myQR membuat QR kontak pemilik nomor, supaya orang bisa memindainya untuk mulai chat.
func (b *bridge) myQR() (any, error) {
	if b.line.contactQR == nil {
		return nil, errOffline
	}
	link, err := b.line.contactQR()
	if err != nil {
		logs.add("QR kontak gagal diambil, " + err.Error())
		return nil, userError("QR kontaknya gagal diambil. Coba lagi sebentar.")
	}
	image, err := qrDataURI(link)
	if err != nil {
		return nil, err
	}
	return map[string]any{"image": image}, nil
}
