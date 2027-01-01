package engine

import (
	"context"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"image"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"sync"
	"time"

	"go.mau.fi/whatsmeow"
	"go.mau.fi/whatsmeow/appstate"
	"go.mau.fi/whatsmeow/proto/waE2E"
	"go.mau.fi/whatsmeow/proto/waHistorySync"
	"go.mau.fi/whatsmeow/proto/waMmsRetry"
	"go.mau.fi/whatsmeow/proto/waWeb"
	"go.mau.fi/whatsmeow/types"
	"go.mau.fi/whatsmeow/types/events"
	"google.golang.org/protobuf/proto"
)

const attachMost = 64 << 20

type webMessage = waWeb.WebMessageInfo

const historyOnDemand = waHistorySync.HistorySync_ON_DEMAND

type fetcher func(context.Context, whatsmeow.DownloadableMessage, whatsmeow.File) error

type chatRow struct {
	ID       string `json:"id"`
	Name     string `json:"name"`
	At       int64  `json:"at"`
	Unread   int    `json:"unread,omitempty"`
	Group    bool   `json:"group,omitempty"`
	Pinned   bool   `json:"pinned,omitempty"`
	Archived bool   `json:"archived,omitempty"`
	Muted    bool   `json:"muted,omitempty"`
	Fav      bool   `json:"fav,omitempty"`
	Parent   string `json:"parent,omitempty"` // komunitasnya
	News     bool   `json:"news,omitempty"`   // grup pengumuman komunitas
	Last     string `json:"last"`
	Kind     string `json:"kind,omitempty"`
	Who      string `json:"who,omitempty"`
	Mine     bool   `json:"mine,omitempty"`
	State    int    `json:"state,omitempty"`
	Del      int    `json:"del,omitempty"`
}

type reactRow struct {
	Emoji string `json:"e"`
	Who   string `json:"who"`
}

type msgRow struct {
	N         int64      `json:"n"`
	ID        string     `json:"id"`
	Sender    string     `json:"sender"`
	Who       string     `json:"who"`
	Mine      bool       `json:"mine,omitempty"`
	At        int64      `json:"at"`
	Kind      string     `json:"kind"`
	Text      string     `json:"text,omitempty"`
	Name      string     `json:"name,omitempty"`
	Mime      string     `json:"mime,omitempty"`
	Size      int64      `json:"size,omitempty"`
	Secs      int        `json:"secs,omitempty"`
	W         int        `json:"w,omitempty"`
	H         int        `json:"h,omitempty"`
	Bg        int64      `json:"bg,omitempty"`
	Thumb     string     `json:"thumb,omitempty"`
	Wave      string     `json:"wave,omitempty"`
	Quote     string     `json:"quote,omitempty"`
	QuoteWho  string     `json:"quoteWho,omitempty"`
	QuoteText string     `json:"quoteText,omitempty"`
	File      string     `json:"file,omitempty"`
	State     int        `json:"state,omitempty"`
	Del       int        `json:"del,omitempty"`
	Edited    bool       `json:"edited,omitempty"`
	Fwd       bool       `json:"fwd,omitempty"`
	Star      bool       `json:"star,omitempty"`
	Tags      []string   `json:"tags,omitempty"`
	Seen      bool       `json:"seen,omitempty"`
	Reacts    []reactRow `json:"reacts,omitempty"`
	Poll      *pollRow   `json:"poll,omitempty"`
	Event     *eventRow  `json:"event,omitempty"`
}

// ChatVersion berubah setiap kali isi chat berubah. Nol berarti penyimpanannya belum pernah dibuat.
func ChatVersion(dataDir string) int64 {
	if _, err := os.Stat(filepath.Join(dataDir, "chat.db")); err != nil {
		return 0
	}
	x, err := openInbox(dataDir)
	if err != nil {
		return 0
	}
	return x.version.Load()
}

type chatArgs struct {
	Chat    string `json:"chat"`
	ID      string `json:"id"`
	Text    string `json:"text"`
	To      string `json:"to"`    // tujuan penerusan
	Plain   bool   `json:"plain"` // tanpa tanda diteruskan
	Quote   string `json:"quote"`
	QuoteIn string `json:"quoteIn"` // obrolan asal kutipannya, dipakai saat membalas status
	Emoji   string `json:"emoji"`
	On      bool   `json:"on"`
	File    string `json:"file"`
	Name    string `json:"name"`
	Mime    string `json:"mime"`
	Limit   int    `json:"limit"`
	Secs    int    `json:"secs"` // lamanya pesan disematkan
	Version int64  `json:"version"`

	Bg      uint32   `json:"bg"`      // warna latar status tulisan
	Parent  bool     `json:"parent"`  // komunitas, bukan grup biasa
	Members []string `json:"members"` // anggota grup baru
	From    string   `json:"from"`    // obrolan asal stiker
	Of      string   `json:"of"`      // pesan asal stiker
	Thumb   string   `json:"thumb"`   // cuplikan video dari kamera
	W       int      `json:"w"`
	H       int      `json:"h"`

	Options []string `json:"options"` // pilihan polling
	Lat     float64  `json:"lat"`
	Lon     float64  `json:"lon"`
	Place   string   `json:"place"` // tempat acara
	Start   int64    `json:"start"`
	End     int64    `json:"end"`
}

// Chat melayani semua kebutuhan tampilan chat. Argumen dan hasilnya berbentuk JSON.
func Chat(dataDir, method, args string) (string, error) {
	x, err := openInbox(dataDir)
	if err != nil {
		return "", errors.New("Penyimpanan chat tidak bisa dibuka")
	}
	var a chatArgs
	if args != "" {
		if err := json.Unmarshal([]byte(args), &a); err != nil {
			return "", errors.New("Permintaannya tidak dikenal")
		}
	}
	st.mu.Lock()
	b, online := st.bridge, st.running && st.connected
	st.mu.Unlock()
	if b != nil && b.view != x {
		b = nil
	}
	out, err := chatDo(x, b, online, method, a)
	if err != nil {
		var u userError
		if !errors.As(err, &u) {
			logs.add("Tampilan chat, " + method + " gagal, " + err.Error())
		}
		return "", errors.New(explain(err))
	}
	data, err := json.Marshal(out)
	return string(data), err
}

var errOffline = userError("Belum tersambung ke WhatsApp. Cek internet dan sambungannya di Pengaturan.")

func chatDo(x *inbox, b *bridge, online bool, method string, a chatArgs) (any, error) {
	switch method {
	case "list":
		return x.list()
	case "messages":
		return x.messages(a.Chat, a.Limit, a.Version)
	case "statuses":
		return x.statuses(b)
	case "usage":
		return x.usage(), nil
	case "clearMedia":
		x.clearMedia()
		return x.usage(), nil
	case "wipe":
		x.wipe()
		return x.usage(), nil
	case "removeFile":
		return true, x.removeFile(a.Chat, a.ID)
	case "contacts":
		return x.people(b), nil
	case "calls":
		return x.calls()
	case "stickers":
		return x.stickers()
	case "starred":
		return x.starred()
	case "seeCommunity":
		x.seeLinks(a.Chat)
		return true, nil
	case "dropSticker":
		x.mu.Lock()
		x.exec(`UPDATE stickers SET used=0 WHERE sum=?`, a.ID)
		x.mu.Unlock()
		return true, nil
	case "fav":
		x.setFav(a.Chat, a.On)
		return true, nil
	case "readAll":
		if !online {
			b = nil
		}
		return true, x.readAll(b)
	case "about":
		if b == nil { // sambungannya mati, tidak ada kontak untuk mencari namanya
			return map[string]any{}, nil
		}
		return b.about(a.Chat, online)
	}
	if b == nil || !online {
		if method == "open" || method == "seen" {
			x.open(a.Chat, a.ID, nil)
			return true, nil
		}
		return nil, errOffline
	}
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Minute)
	defer cancel()
	switch method {
	case "open", "seen":
		x.open(a.Chat, a.ID, b)
		return true, nil
	case "send":
		return b.chatSend(ctx, a)
	case "sendFile":
		return b.chatSendFile(ctx, a)
	case "sendVoice":
		return b.chatSendVoice(ctx, a)
	case "sendPlace":
		return b.sendPlace(ctx, a)
	case "sendContacts":
		return b.sendContacts(ctx, a)
	case "sendPoll":
		return b.sendPoll(ctx, a)
	case "sendEvent":
		return b.sendEvent(ctx, a)
	case "vote":
		return b.castVote(ctx, a)
	case "forward":
		return b.chatForward(ctx, a)
	case "star":
		return true, b.chatStar(a)
	case "postStatus":
		return b.postStatus(ctx, a)
	case "lookup":
		return b.lookup(ctx, a.Text)
	case "createGroup":
		return b.createGroup(a)
	case "stickerFile":
		return b.stickerFile(ctx, a)
	case "stickerSound":
		return b.stickerSound(ctx, a)
	case "sendSticker":
		return b.sendSticker(ctx, a)
	case "favSticker":
		return true, b.favSticker(a)
	case "makeSticker":
		return b.makeSticker(a)
	case "pin":
		return true, b.chatPin(a)
	case "pinMessage":
		return true, b.chatPinMessage(ctx, a)
	case "refill":
		return b.refill(), nil
	case "myQr":
		return b.myQR()
	case "download":
		return b.chatDownload(ctx, a.Chat, a.ID)
	case "react":
		return true, b.chatReact(ctx, a)
	case "revoke":
		return true, b.chatRevoke(ctx, a)
	case "older":
		return true, b.chatOlder(a.Chat)
	case "face":
		return b.face(ctx, a.Chat)
	case "otherGroups":
		return b.otherGroups(a.Chat)
	case "photo":
		return b.photo(ctx, a.Chat)
	}
	return nil, errors.New("perintah tidak dikenal")
}

func (x *inbox) list() (any, error) {
	rows, err := x.db.Query(`SELECT c.jid,c.name,c.at,c.unread,c.pinned,c.archived,c.muted,c.parent,c.news,EXISTS(SELECT 1 FROM favs WHERE favs.chat=c.jid),
		IFNULL(m.kind,''),IFNULL(SUBSTR(m.text,1,200),''),IFNULL(m.name,''),IFNULL(m.who,''),IFNULL(m.mine,0),IFNULL(m.state,0),IFNULL(m.del,0)
		FROM chats c LEFT JOIN msgs m ON m.n=(SELECT n FROM msgs WHERE chat=c.jid ORDER BY at DESC, n DESC LIMIT 1)
		WHERE c.jid<>? AND (c.at>0 OR c.name<>'' AND c.hidden=0 AND (c.pinned=1 OR c.jid LIKE '%@g.us'))
		ORDER BY c.pinned DESC, c.at DESC, c.name COLLATE NOCASE LIMIT 800`, statusRoom)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	version, now := x.version.Load(), time.Now().Unix()
	chats := []chatRow{}
	for rows.Next() {
		var c chatRow
		var muted int64
		var e slip
		if err := rows.Scan(&c.ID, &c.Name, &c.At, &c.Unread, &c.Pinned, &c.Archived, &muted, &c.Parent, &c.News, &c.Fav, &e.kind, &e.text, &e.name, &c.Who, &c.Mine, &c.State, &c.Del); err != nil {
			return nil, err
		}
		c.Group = strings.HasSuffix(c.ID, "@"+types.GroupServer)
		c.Muted = muted > now
		if c.Kind = e.kind; e.text != "" && (e.kind == "foto" || e.kind == "video" || e.kind == "gif") {
			e.kind = "teks" // jenisnya sudah ditandai gambar kecil di depannya
		}
		c.Last = short(e, 120)
		if c.Name == "" {
			c.Name = roomName(c.ID)
		}
		chats = append(chats, c)
	}
	var fresh int
	_ = x.db.QueryRow(`SELECT COUNT(*) FROM msgs WHERE chat=? AND mine=0 AND seen=0 AND at>?`, statusRoom, now-int64(statusTTL.Seconds())).Scan(&fresh)
	return map[string]any{"version": version, "chats": chats, "status": fresh, "faces": x.knownFaces(), "communities": x.communities(), "links": x.links()}, rows.Err()
}

func roomName(id string) string {
	user, server, _ := strings.Cut(id, "@")
	switch server {
	case types.GroupServer:
		return "Grup"
	case types.DefaultUserServer:
		return phoneText(user)
	}
	return "Tanpa nama"
}

const msgColumns = `n,id,sender,who,mine,at,kind,text,name,mime,size,secs,w,h,bg,thumb,quote,quotewho,quotetext,file,state,del,edited,seen,wave,fwd,tags,EXISTS(SELECT 1 FROM stars WHERE stars.chat=msgs.chat AND stars.id=msgs.id)`

func scanMsg(rows interface{ Scan(...any) error }) (msgRow, error) {
	var m msgRow
	var thumb, wave []byte
	var tags string
	err := rows.Scan(&m.N, &m.ID, &m.Sender, &m.Who, &m.Mine, &m.At, &m.Kind, &m.Text, &m.Name, &m.Mime, &m.Size, &m.Secs, &m.W, &m.H, &m.Bg, &thumb,
		&m.Quote, &m.QuoteWho, &m.QuoteText, &m.File, &m.State, &m.Del, &m.Edited, &m.Seen, &wave, &m.Fwd, &tags, &m.Star)
	if tags != "" {
		_ = json.Unmarshal([]byte(tags), &m.Tags)
	}
	if len(thumb) > 0 {
		m.Thumb = base64.StdEncoding.EncodeToString(thumb)
	}
	if len(wave) > 0 {
		m.Wave = base64.StdEncoding.EncodeToString(wave)
	}
	return m, err
}

func (x *inbox) messages(room string, limit int, known int64) (any, error) {
	if limit <= 0 {
		limit = 50
	}
	limit = min(limit, inboxPerChat+100)
	x.mu.Lock()
	version := x.rooms[room]
	x.mu.Unlock()
	if known > 0 && known == version {
		return map[string]any{"same": true, "version": version}, nil
	}
	rows, err := x.db.Query(`SELECT `+msgColumns+` FROM msgs WHERE chat=? AND (gone=0 OR gone>?) ORDER BY at DESC, n DESC LIMIT ?`, room, time.Now().Unix(), limit+1)
	if err != nil {
		return nil, err
	}
	msgs, at := []msgRow{}, map[string]int{}
	for rows.Next() {
		m, err := scanMsg(rows)
		if err != nil {
			rows.Close()
			return nil, err
		}
		msgs = append(msgs, m)
	}
	rows.Close()
	more := len(msgs) > limit
	if more {
		msgs = msgs[:limit]
	}
	for i, j := 0, len(msgs)-1; i < j; i, j = i+1, j-1 {
		msgs[i], msgs[j] = msgs[j], msgs[i]
	}
	for i, m := range msgs {
		at[m.ID] = i
	}
	if rows, err := x.db.Query(`SELECT id,emoji,who FROM reacts WHERE chat=?`, room); err == nil {
		for rows.Next() {
			var id string
			var r reactRow
			if rows.Scan(&id, &r.Emoji, &r.Who) == nil {
				if i, ok := at[id]; ok {
					msgs[i].Reacts = append(msgs[i].Reacts, r)
				}
			}
		}
		rows.Close()
	}
	x.fillPolls(room, msgs, at)
	return map[string]any{"version": version, "msgs": msgs, "more": more, "pins": x.pins(room)}, nil
}

type statusRow struct {
	Who    string   `json:"who"`
	Mine   bool     `json:"mine,omitempty"`
	At     int64    `json:"at"`
	Fresh  int      `json:"fresh"`
	Chat   string   `json:"chat"` // obrolan untuk membalasnya
	Status []msgRow `json:"items"`
}

func (x *inbox) statuses(b *bridge) (any, error) {
	rows, err := x.db.Query(`SELECT `+msgColumns+` FROM msgs WHERE chat=? AND at>? ORDER BY at, n`, statusRoom, time.Now().Add(-statusTTL).Unix())
	if err != nil {
		return nil, err
	}
	var msgs []msgRow
	for rows.Next() {
		m, err := scanMsg(rows)
		if err != nil {
			rows.Close()
			return nil, err
		}
		msgs = append(msgs, m)
	}
	rows.Close()
	people, at := []*statusRow{}, map[string]*statusRow{}
	for _, m := range msgs {
		key := m.Sender
		if j, err := types.ParseJID(m.Sender); err == nil && b != nil {
			key = b.person1(j).String()
		}
		if m.Mine {
			key = "aku"
		}
		s := at[key]
		if s == nil {
			s = &statusRow{Mine: m.Mine, Chat: key}
			at[key] = s
			people = append(people, s)
		}
		s.Who, s.At = m.Who, m.At
		if !m.Seen && !m.Mine {
			s.Fresh++
		}
		s.Status = append(s.Status, m)
	}
	sort.SliceStable(people, func(i, j int) bool {
		a, b := people[i], people[j]
		if a.Mine != b.Mine {
			return a.Mine
		}
		if (a.Fresh > 0) != (b.Fresh > 0) {
			return a.Fresh > 0
		}
		return a.At > b.At
	})
	return map[string]any{"people": people}, nil
}

// open menandai obrolan atau status sudah dilihat di sini. Tanda dibaca baru dikirim ke orangnya bila dinyalakan.
func (x *inbox) open(room, id string, b *bridge) {
	type sender struct{ jid string }
	unread := map[sender][]types.MessageID{}
	last := time.Now()
	x.mu.Lock()
	if room == statusRoom {
		var who string
		var del int
		if x.db.QueryRow(`SELECT sender, del FROM msgs WHERE chat=? AND id=? AND mine=0 AND seen=0`, room, id).Scan(&who, &del) == nil {
			if del == 0 { // yang sudah dihapus tidak perlu dikabari
				unread[sender{who}] = []types.MessageID{id}
			}
			x.exec(`UPDATE msgs SET seen=1 WHERE chat=? AND id=?`, room, id)
			x.changed(room)
		}
	} else {
		var count int
		var seen int64
		if x.db.QueryRow(`SELECT unread, seen FROM chats WHERE jid=?`, room).Scan(&count, &seen) == nil && count > 0 {
			rows, err := x.db.Query(`SELECT id, sender FROM msgs WHERE chat=? AND mine=0 AND at>=? ORDER BY at DESC, n DESC LIMIT ?`, room, seen, min(count, 100))
			if err == nil {
				for rows.Next() {
					var id, who string
					if rows.Scan(&id, &who) == nil {
						unread[sender{who}] = append(unread[sender{who}], id)
					}
				}
				rows.Close()
			}
			x.exec(`UPDATE chats SET unread=0, seen=? WHERE jid=?`, last.Unix(), room)
			x.version.Add(1)
		}
	}
	x.mu.Unlock()
	if b == nil || !cfg().ChatRead || b.line.markRead == nil {
		return
	}
	chat, err := x.address(room)
	if err != nil {
		return
	}
	for s, ids := range unread {
		who, err := types.ParseJID(s.jid)
		if err == nil {
			err = b.line.markRead(ids, last, chat, who)
		}
		if err != nil {
			logs.add("Tanda dibaca gagal dikirim, " + err.Error())
		}
	}
}

// address mengembalikan alamat asli obrolannya untuk mengirim.
func (x *inbox) address(room string) (types.JID, error) {
	if room == statusRoom {
		return types.StatusBroadcastJID, nil
	}
	raw := ""
	_ = x.db.QueryRow(`SELECT raw FROM chats WHERE jid=?`, room).Scan(&raw)
	if raw == "" {
		raw = room
	}
	j, err := types.ParseJID(raw)
	if err == nil && (j.User == "" || j.Server != types.DefaultUserServer && j.Server != types.GroupServer && j.Server != types.HiddenUserServer) {
		err = errors.New("alamat obrolan tidak dikenal")
	}
	return j, err
}

type stored struct {
	msgRow
	raw []byte
}

func (x *inbox) find(room, id string) (stored, error) {
	var s stored
	m, err := scanMsg(x.db.QueryRow(`SELECT `+msgColumns+` FROM msgs WHERE chat=? AND id=?`, room, id))
	if err != nil {
		return s, userError("Pesannya sudah tidak ada.")
	}
	s.msgRow = m
	err = x.db.QueryRow(`SELECT raw FROM msgs WHERE chat=? AND id=?`, room, id).Scan(&s.raw)
	return s, err
}

func (s stored) message() *waE2E.Message {
	m := &waE2E.Message{}
	if len(s.raw) == 0 || proto.Unmarshal(s.raw, m) != nil {
		return &waE2E.Message{Conversation: proto.String(s.Text)}
	}
	return m
}

// quoting menyusun keterangan kutipan dan pesan sementara.
func (b *bridge) quoting(a chatArgs) (*waE2E.ContextInfo, error) {
	x := b.view
	var expiry uint32
	_ = x.db.QueryRow(`SELECT expiry FROM chats WHERE jid=?`, a.Chat).Scan(&expiry)
	ci := &waE2E.ContextInfo{}
	if expiry > 0 {
		ci.Expiration = proto.Uint32(expiry)
	}
	if a.Quote != "" {
		from := a.Chat
		if a.QuoteIn == statusRoom {
			from = statusRoom
			ci.RemoteJID = proto.String(types.StatusBroadcastJID.String())
		}
		q, err := x.find(from, a.Quote)
		if err != nil {
			return nil, err
		}
		ci.StanzaID, ci.Participant, ci.QuotedMessage = proto.String(q.ID), proto.String(q.Sender), q.message()
	}
	if ci.Expiration == nil && ci.StanzaID == nil {
		return nil, nil
	}
	return ci, nil
}

type sentRow struct {
	ID string `json:"id"`
}

// deliverChat mengirim pesan yang ditulis di aplikasi.
func (b *bridge) deliverChat(ctx context.Context, room string, m *waE2E.Message) (*sentRow, error) {
	to, err := b.view.address(room)
	if err != nil {
		return nil, err
	}
	out := m
	if m.GetStickerMessage().GetAudioMessage() != nil { // stiker bersuara dibungkus, supaya bunyinya ikut
		out = &waE2E.Message{AudioStickerMessage: &waE2E.FutureProofMessage{Message: m}}
	}
	res, err := b.wa.SendMessage(ctx, to, out)
	if err != nil {
		logs.add("Pesan gagal terkirim, " + err.Error())
		return nil, userError("Pesannya gagal terkirim. Cek sambungan internetnya, lalu coba lagi.")
	}
	b.recordSent(to, res.ID, m)
	return &sentRow{ID: res.ID}, nil
}

func (b *bridge) chatSend(ctx context.Context, a chatArgs) (any, error) {
	text := strings.TrimSpace(a.Text)
	if text == "" {
		return nil, userError("Pesannya masih kosong.")
	}
	ci, err := b.quoting(a)
	if err != nil {
		return nil, err
	}
	m := &waE2E.Message{Conversation: proto.String(text)}
	if ci != nil {
		m = &waE2E.Message{ExtendedTextMessage: &waE2E.ExtendedTextMessage{Text: proto.String(text), ContextInfo: ci}}
	}
	return b.deliverChat(ctx, a.Chat, m)
}

func (b *bridge) chatSendFile(ctx context.Context, a chatArgs) (any, error) {
	// Hanya berkas yang baru dipilih di aplikasi yang boleh dikirim.
	path := filepath.Join(b.view.dir, "kirim", filepath.Base(a.File))
	defer os.Remove(path)
	stat, err := os.Stat(path)
	if err != nil || stat.IsDir() {
		return nil, userError("Berkasnya tidak ditemukan. Pilih lagi ya.")
	}
	if stat.Size() > attachMost {
		return nil, userError("Berkasnya terlalu besar, batasnya 64 MB.")
	}
	data, err := os.ReadFile(path)
	if err != nil {
		return nil, err
	}
	ci, err := b.quoting(a)
	if err != nil {
		return nil, err
	}
	mime, _, _ := strings.Cut(a.Mime, ";")
	kind, m := whatsmeow.MediaDocument, &waE2E.Message{}
	switch {
	case mime == "image/jpeg" || mime == "image/png":
		kind = whatsmeow.MediaImage
	case mime == "video/mp4":
		kind = whatsmeow.MediaVideo
	case strings.HasPrefix(mime, "audio/"):
		kind = whatsmeow.MediaAudio
	}
	up, err := b.upload(ctx, data, kind)
	if err != nil {
		return nil, err
	}
	var caption *string
	if s := strings.TrimSpace(a.Text); s != "" {
		caption = proto.String(s)
	}
	size := proto.Uint64(uint64(len(data)))
	switch kind {
	case whatsmeow.MediaImage:
		v := &waE2E.ImageMessage{URL: proto.String(up.URL), DirectPath: proto.String(up.DirectPath), MediaKey: up.MediaKey, FileEncSHA256: up.FileEncSHA256, FileSHA256: up.FileSHA256,
			FileLength: size, Mimetype: proto.String(mime), Caption: caption, ContextInfo: ci}
		if f, err := os.Open(path); err == nil {
			if c, _, err := image.DecodeConfig(f); err == nil {
				v.Width, v.Height = proto.Uint32(uint32(c.Width)), proto.Uint32(uint32(c.Height))
			}
			f.Close()
		}
		if thumb, err := b.host.Thumbnail(data); err == nil && len(thumb) > 0 {
			v.JPEGThumbnail = thumb
		}
		m.ImageMessage = v
	case whatsmeow.MediaVideo:
		m.VideoMessage = &waE2E.VideoMessage{URL: proto.String(up.URL), DirectPath: proto.String(up.DirectPath), MediaKey: up.MediaKey, FileEncSHA256: up.FileEncSHA256, FileSHA256: up.FileSHA256,
			FileLength: size, Mimetype: proto.String(mime), Caption: caption, ContextInfo: ci}
		if thumb, err := base64.StdEncoding.DecodeString(a.Thumb); err == nil && isPicture(thumb) && len(thumb) < 60000 {
			m.VideoMessage.JPEGThumbnail = thumb
		}
		if a.Secs > 0 && a.W > 0 && a.H > 0 {
			m.VideoMessage.Seconds, m.VideoMessage.Width, m.VideoMessage.Height = proto.Uint32(uint32(a.Secs)), proto.Uint32(uint32(a.W)), proto.Uint32(uint32(a.H))
		}
	case whatsmeow.MediaAudio:
		m.AudioMessage = &waE2E.AudioMessage{URL: proto.String(up.URL), DirectPath: proto.String(up.DirectPath), MediaKey: up.MediaKey, FileEncSHA256: up.FileEncSHA256, FileSHA256: up.FileSHA256,
			FileLength: size, Mimetype: proto.String(mime), ContextInfo: ci}
	default:
		if mime == "" {
			mime = "application/octet-stream"
		}
		name := clip(strings.TrimSpace(a.Name), 120)
		if name == "" {
			name = "berkas"
		}
		m.DocumentMessage = &waE2E.DocumentMessage{URL: proto.String(up.URL), DirectPath: proto.String(up.DirectPath), MediaKey: up.MediaKey, FileEncSHA256: up.FileEncSHA256, FileSHA256: up.FileSHA256,
			FileLength: size, Mimetype: proto.String(mime), FileName: proto.String(name), Title: proto.String(name), Caption: caption, ContextInfo: ci}
	}
	sent, err := b.deliverChat(ctx, a.Chat, m)
	if err == nil {
		b.view.keep(a.Chat, sent.ID, mime, a.Name, data)
	}
	return sent, err
}

func (b *bridge) chatReact(ctx context.Context, a chatArgs) error {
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
	m := b.wa.BuildReaction(to, who, s.ID, a.Emoji)
	if _, err := b.wa.SendMessage(ctx, to, m); err != nil {
		return userError("Reaksinya gagal terkirim, coba lagi.")
	}
	b.recordSent(to, "", m)
	return nil
}

// chatRevoke menarik pesan sendiri untuk semua orang.
func (b *bridge) chatRevoke(ctx context.Context, a chatArgs) error {
	s, err := b.view.find(a.Chat, a.ID)
	if err != nil {
		return err
	}
	if s.Del > 0 {
		return userError("Pesan ini memang sudah dihapus.")
	}
	if !s.Mine {
		return userError("Cuma pesanmu sendiri yang bisa ditarik.")
	}
	to, err := b.view.address(a.Chat)
	if err != nil {
		return err
	}
	m := b.line.revoke(to, types.EmptyJID, s.ID)
	if _, err := b.wa.SendMessage(ctx, to, m); err != nil {
		return userError("Pesannya gagal ditarik, coba lagi.")
	}
	b.view.revoked(a.Chat, s.ID, "")
	return nil
}

// chatOlder meminta pesan yang lebih lama ke HP utama. Jawabannya datang belakangan.
func (b *bridge) chatOlder(room string) error {
	x := b.view
	to, err := x.address(room)
	if err != nil {
		return err
	}
	var a anchor
	var at int64
	from := []anchor{}
	if x.db.QueryRow(`SELECT id,mine,at FROM msgs WHERE chat=? ORDER BY at, n LIMIT 1`, room).Scan(&a.ID, &a.Mine, &at) == nil {
		from = append(from, a)
	} else {
		if b.line.known != nil {
			from = b.line.known(to)
		}
		at = b.now().Unix()
	}
	if len(from) == 0 {
		return userError("Belum ada pesan yang dikenal dari chat ini, jadi pesan lamanya belum bisa diminta.")
	}
	for _, a := range from {
		info := &types.MessageInfo{ID: a.ID, Timestamp: time.Unix(at, 0), MessageSource: types.MessageSource{Chat: to, IsFromMe: a.Mine}}
		if err := b.line.older(info, 50); err != nil {
			logs.add("Pesan lama gagal diminta, " + err.Error())
			return userError("Pesan lama gagal diminta. Coba lagi sebentar.")
		}
	}
	return nil
}

// mediaName adalah nama berkas media di HP ini, tidak memuat nomor siapa pun.
func mediaName(key, mime, name string) string {
	sum := sha256.Sum256([]byte(key))
	return hex.EncodeToString(sum[:16]) + "." + extFor(mime, name)
}

// keep menyimpan media yang baru dikirim, supaya tidak perlu diunduh lagi untuk dilihat.
func (x *inbox) keep(room, id, mime, title string, data []byte) {
	folder := filepath.Join(x.dir, "media")
	name := mediaName(room+"|"+id, mime, title)
	if os.MkdirAll(folder, 0o700) != nil || os.WriteFile(filepath.Join(folder, name), data, 0o600) != nil {
		return
	}
	x.mu.Lock()
	defer x.mu.Unlock()
	if x.exec(`UPDATE msgs SET file=? WHERE chat=? AND id=?`, name, room, id) == 0 {
		x.drop(name)
		return
	}
	x.changed(room)
}

var fetching sync.Map

// chatDownload mengunduh satu media, hanya saat diminta.
func (b *bridge) chatDownload(ctx context.Context, room, id string) (any, error) {
	x := b.view
	key := room + "|" + id
	lock, _ := fetching.LoadOrStore(key, &sync.Mutex{})
	lock.(*sync.Mutex).Lock()
	defer func() { lock.(*sync.Mutex).Unlock(); fetching.Delete(key) }()
	s, err := x.find(room, id)
	if err != nil {
		return nil, err
	}
	folder := filepath.Join(x.dir, "media")
	if s.File != "" {
		if _, err := os.Stat(filepath.Join(folder, s.File)); err == nil {
			return map[string]any{"file": s.File}, nil
		}
	}
	m := s.message()
	file := downloadable(m)
	if file == nil {
		return nil, userError("Pesan ini tidak punya media.")
	}
	if err := os.MkdirAll(folder, 0o700); err != nil {
		return nil, err
	}
	name := mediaName(key, s.Mime, s.Name)
	path := filepath.Join(folder, name)
	defer os.Remove(path + ".part")
	err = b.fetchTo(ctx, file, path+".part")
	var gone whatsmeow.DownloadHTTPError
	if errors.As(err, &gone) && b.line.retry != nil {
		// Berkasnya sudah dibuang server. HP yang masih menyimpannya diminta mengunggah lagi.
		who, _ := types.ParseJID(s.Sender)
		chat, e := x.address(room)
		if e == nil {
			var fresh string
			fresh, e = b.line.retry(&types.MessageInfo{ID: id, MessageSource: types.MessageSource{Chat: chat, Sender: who, IsFromMe: s.Mine, IsGroup: chat.Server == types.GroupServer || room == statusRoom}}, file.GetMediaKey())
			if e == nil {
				setPath(m, fresh)
				err = b.fetchTo(ctx, file, path+".part")
			}
		}
		if e != nil {
			return nil, userError("Medianya sudah dihapus dari server WhatsApp. Buka lewat HP utama kalau masih ada di sana.")
		}
	}
	if err != nil {
		logs.add("Media gagal diunduh, " + err.Error())
		return nil, userError("Medianya gagal diunduh. Coba lagi ya.")
	}
	if err := os.Rename(path+".part", path); err != nil {
		return nil, err
	}
	x.mu.Lock()
	defer x.mu.Unlock()
	if x.exec(`UPDATE msgs SET file=? WHERE chat=? AND id=?`, name, room, id) == 0 {
		x.drop(name) // keburu hilang saat sedang diunduh, misalnya status yang dihapus
		return nil, userError("Pesannya sudah tidak ada.")
	}
	x.changed(room)
	return map[string]any{"file": name}, nil
}

func (b *bridge) fetchTo(ctx context.Context, m whatsmeow.DownloadableMessage, path string) error {
	f, err := os.OpenFile(path, os.O_RDWR|os.O_CREATE|os.O_TRUNC, 0o600)
	if err != nil {
		return err
	}
	defer f.Close()
	return b.line.fetch(ctx, m, f)
}

func downloadable(m *waE2E.Message) whatsmeow.DownloadableMessage {
	switch {
	case m.ImageMessage != nil:
		return m.ImageMessage
	case m.VideoMessage != nil:
		return m.VideoMessage
	case m.AudioMessage != nil:
		return m.AudioMessage
	case m.DocumentMessage != nil:
		return m.DocumentMessage
	case m.StickerMessage != nil:
		return m.StickerMessage
	}
	return nil
}

func setPath(m *waE2E.Message, path string) {
	switch {
	case m.ImageMessage != nil:
		m.ImageMessage.DirectPath = &path
	case m.VideoMessage != nil:
		m.VideoMessage.DirectPath = &path
	case m.AudioMessage != nil:
		m.AudioMessage.DirectPath = &path
	case m.DocumentMessage != nil:
		m.DocumentMessage.DirectPath = &path
	case m.StickerMessage != nil:
		m.StickerMessage.DirectPath = &path
	}
}

var mediaExt = map[string]string{"image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif", "video/mp4": "mp4", "video/3gpp": "3gp", "video/quicktime": "mov", "video/webm": "webm",
	"audio/ogg": "ogg", "audio/mpeg": "mp3", "audio/mp4": "m4a", "audio/aac": "aac", "audio/wav": "wav", "audio/x-wav": "wav", "application/pdf": "pdf"}

// extFor memilih akhiran berkas, hanya huruf dan angka.
func extFor(mime, name string) string {
	mime, _, _ = strings.Cut(strings.ToLower(mime), ";")
	if e := mediaExt[strings.TrimSpace(mime)]; e != "" {
		return e
	}
	e := strings.ToLower(strings.TrimPrefix(filepath.Ext(name), "."))
	for _, c := range e {
		if (c < 'a' || c > 'z') && (c < '0' || c > '9') {
			return "bin"
		}
	}
	if e == "" || len(e) > 5 {
		return "bin"
	}
	return e
}

func (x *inbox) removeFile(room, id string) error {
	s, err := x.find(room, id)
	if err != nil {
		return err
	}
	x.mu.Lock()
	defer x.mu.Unlock()
	x.drop(s.File)
	x.exec(`UPDATE msgs SET file='' WHERE chat=? AND id=?`, room, id)
	x.changed(room)
	return nil
}

func (x *inbox) clearMedia() {
	x.mu.Lock()
	defer x.mu.Unlock()
	_ = os.RemoveAll(filepath.Join(x.dir, "media"))
	_ = os.RemoveAll(filepath.Join(x.dir, "kirim"))
	x.exec(`UPDATE msgs SET file='' WHERE file<>''`)
	v := x.version.Add(1)
	for room := range x.rooms {
		x.rooms[room] = v
	}
}

func folderSize(path string) (size int64, files int) {
	list, _ := os.ReadDir(path)
	for _, e := range list {
		if i, err := e.Info(); err == nil && !e.IsDir() {
			size += i.Size()
			files++
		}
	}
	return
}

func (x *inbox) usage() any {
	media, files := folderSize(filepath.Join(x.dir, "media"))
	var text int64
	for _, s := range []string{"chat.db", "chat.db-wal"} {
		if i, err := os.Stat(filepath.Join(x.dir, s)); err == nil {
			text += i.Size()
		}
	}
	var count int64
	_ = x.db.QueryRow(`SELECT COUNT(*) FROM msgs`).Scan(&count)
	faces, _ := folderSize(filepath.Join(x.dir, "foto"))
	return map[string]any{"media": media, "files": files, "text": text + faces, "messages": count}
}

// people adalah kontak dan grup untuk memulai chat baru.
func (x *inbox) people(b *bridge) any {
	out, had, me := []chatRow{}, map[string]bool{}, ""
	if b != nil {
		if pn, _ := b.ownIDs(); pn.User != "" {
			me = pn.ToNonAD().String()
		}
	}
	if rows, err := x.db.Query(`SELECT jid,name FROM chats WHERE name<>'' AND jid<>?`, statusRoom); err == nil {
		for rows.Next() {
			var c chatRow
			if rows.Scan(&c.ID, &c.Name) == nil {
				c.Group = strings.HasSuffix(c.ID, "@"+types.GroupServer)
				out, had[c.ID] = append(out, c), true
			}
		}
		rows.Close()
	}
	if b != nil && b.line.contacts != nil {
		for j, c := range b.line.contacts() {
			name := strings.TrimSpace(c.FullName)
			if name == "" {
				name = strings.TrimSpace(c.FirstName)
			}
			if name != "" && j.Server == types.DefaultUserServer && !had[j.String()] {
				out = append(out, chatRow{ID: j.ToNonAD().String(), Name: name})
			}
		}
	}
	sort.Slice(out, func(i, j int) bool { return strings.ToLower(out[i].Name) < strings.ToLower(out[j].Name) })
	return map[string]any{"people": out, "often": x.often(5), "me": me}
}

// learnGroups mengambil nama semua grup sekali saat tersambung.
func (b *bridge) learnGroups() {
	if b.line.groups == nil {
		return
	}
	list, err := b.line.groups()
	if err != nil {
		logs.add("Nama grup gagal diambil, " + err.Error())
		return
	}
	for _, g := range list {
		b.learnGroup(g)
	}
}

func (b *bridge) learnGroup(g *types.GroupInfo) {
	b.view.setCommunity(g)
	if g.IsParent { // induk komunitas bukan tempat mengobrol
		return
	}
	b.view.mu.Lock()
	b.ensure(g.JID.ToNonAD().String(), g.JID)
	b.view.mu.Unlock()
	b.view.rename(g.JID, g.Name)
	b.view.setMembers(g)
	b.view.setParent(g)
}

func (x *inbox) rename(j types.JID, name string) {
	if name = strings.Join(strings.Fields(name), " "); name == "" || j.User == "" {
		return
	}
	x.mu.Lock()
	defer x.mu.Unlock()
	x.exec(`INSERT OR IGNORE INTO chats(jid,raw) VALUES(?,?)`, j.ToNonAD().String(), j.ToNonAD().String())
	if x.exec(`UPDATE chats SET name=? WHERE jid=? AND name<>?`, clip(name, 100), j.ToNonAD().String(), clip(name, 100)) > 0 {
		x.version.Add(1)
	}
}

// chatEvent menerima kabar lain yang dipakai tampilan chat.
func (b *bridge) chatEvent(evt any, parse func(types.JID, *webMessage) (*events.Message, error)) {
	x := b.view
	set := func(j types.JID, column string, value int64) {
		room := b.roomOf(j)
		x.mu.Lock()
		defer x.mu.Unlock()
		if x.exec(`UPDATE chats SET `+column+`=? WHERE jid=?`, value, room) > 0 {
			x.version.Add(1)
		}
	}
	switch v := evt.(type) {
	case *events.Receipt:
		b.receipt(v)
	case *events.GroupInfo:
		if v.Name != nil {
			x.rename(v.JID, v.Name.Name)
		}
		b.groupLinked(v)
		b.groupNews(v)
	case *events.Picture:
		b.faceChanged(v.JID)
	case *events.CallOffer:
		video := false
		if v.Data != nil {
			_, video = v.Data.GetOptionalChildByTag("video")
		}
		b.called(v.BasicCallMeta, video)
	case *events.CallOfferNotice:
		b.called(v.BasicCallMeta, v.Media == "video")
	case *events.JoinedGroup:
		b.learnGroup(&v.GroupInfo)
	case *events.Pin:
		b.pinRoom(v.JID, v.Action.GetPinned())
	case *events.Archive:
		set(v.JID, "archived", int64(flagInt(v.Action.GetArchived())))
	case *events.Mute:
		until := int64(0)
		if v.Action.GetMuted() {
			if until = v.Action.GetMuteEndTimestamp() / 1000; until <= 0 {
				until = 1 << 40
			}
		}
		set(v.JID, "muted", until)
	case *events.MarkChatAsRead:
		if v.Action.GetRead() && !v.FromFullSync {
			set(v.JID, "unread", 0)
		}
	case *events.Star:
		x.setStar(b.roomKey(types.MessageInfo{MessageSource: types.MessageSource{Chat: v.ChatJID}}), v.MessageID, v.Action.GetStarred())
	case *events.AppState:
		if len(v.Index) > 0 && v.Index[0] == appstate.IndexFavorites && v.FavoritesAction != nil {
			b.favorites(v.FavoritesAction.GetFavorites())
		}
		if len(v.Index) > 0 && v.Index[0] == appstate.IndexFavoriteSticker {
			b.favoriteSticker(v.Index, v.StickerAction, v.GetTimestamp()/1000)
		}
	case *events.DeleteForMe:
		if v.FromFullSync {
			return
		}
		room := b.roomKey(types.MessageInfo{MessageSource: types.MessageSource{Chat: v.ChatJID}})
		x.mu.Lock()
		x.remove(`chat=? AND id=?`, room, v.MessageID)
		x.changed(room)
		x.mu.Unlock()
	case *events.ClearChat, *events.DeleteChat:
		j, old := types.EmptyJID, false
		if c, ok := v.(*events.ClearChat); ok {
			j, old = c.JID, c.FromFullSync
		} else if c, ok := v.(*events.DeleteChat); ok {
			j, old = c.JID, c.FromFullSync
		}
		if old { // penghapusan lama tidak boleh membuang riwayat yang baru dikirim HP utama
			return
		}
		room := b.roomKey(types.MessageInfo{MessageSource: types.MessageSource{Chat: j}})
		x.mu.Lock()
		x.remove(`chat=?`, room)
		x.exec(`UPDATE chats SET unread=0 WHERE jid=?`, room)
		if _, ok := v.(*events.DeleteChat); ok {
			x.exec(`UPDATE chats SET at=0, hidden=1 WHERE jid=?`, room)
		}
		x.changed(room)
		x.mu.Unlock()
	case *events.HistorySync:
		b.history(v, parse)
	}
}

// history mengisi chat dari riwayat yang dikirim HP utama, saat baru ditautkan atau saat pesan lama diminta.
func (b *bridge) history(v *events.HistorySync, parse func(types.JID, *webMessage) (*events.Message, error)) {
	x := b.view
	asked := v.Data.GetSyncType() == historyOnDemand
	if asked {
		b.answered.Add(1)
	}
	b.recentStickers(v.Data.GetRecentStickers())
	total := 0
	for _, c := range v.Data.GetConversations() {
		j, err := types.ParseJID(c.GetID())
		if err != nil {
			continue
		}
		msgs := append([]*waHistorySync.HistorySyncMsg{}, c.GetMessages()...)
		sort.SliceStable(msgs, func(i, k int) bool {
			return msgs[i].GetMessage().GetMessageTimestamp() > msgs[k].GetMessage().GetMessageTimestamp()
		})
		if !asked && len(msgs) > inboxHistory {
			msgs = msgs[:inboxHistory] // yang terbaru saja
		}
		// Pasangan LID dan nomornya mungkin belum sempat tersimpan saat riwayatnya datang.
		pn, _ := types.ParseJID(c.GetPnJID())
		room := b.roomKey(types.MessageInfo{MessageSource: types.MessageSource{Chat: j, SenderAlt: pn}})
		for _, m := range msgs {
			b.pinsOf(room, m.GetMessage())
			if e, err := parse(j, m.GetMessage()); err == nil {
				if j.Server == types.HiddenUserServer && pn.User != "" {
					e.Info.SenderAlt, e.Info.RecipientAlt = pn, pn
				}
				b.record(e, false)
				b.votesOf(room, j, m.GetMessage())
				total++
			}
		}
		if asked {
			continue
		}
		if j.Server == types.GroupServer {
			x.rename(j, c.GetName())
		}
		// Riwayat sering datang tanpa tanda sematan, jadi yang sudah tercatat dari pengaturan tidak boleh ditimpa.
		s := b.saved(j)
		x.mu.Lock()
		x.exec(`UPDATE chats SET unread=?, archived=?, pinned=?, expiry=? WHERE jid=?`, c.GetUnreadCount(), flagInt(c.GetArchived() || s.Archived), flagInt(c.GetPinned() > 0 || s.Pinned), c.GetEphemeralExpiration(), room)
		x.mu.Unlock()
	}
	for _, m := range v.Data.GetStatusV3Messages() {
		if e, err := parse(types.StatusBroadcastJID, m); err == nil {
			b.record(e, false)
		}
	}
	x.mu.Lock()
	x.tidy(b.now())
	x.version.Add(1)
	x.mu.Unlock()
	for _, c := range v.Data.GetCallLogRecords() {
		b.callLog(c)
	}
	if total > 0 {
		logs.add("Riwayat chat dari HP utama sudah masuk")
	}
}

var (
	retryMu   sync.Mutex
	retryWait = map[types.MessageID]chan *events.MediaRetry{}
)

// retryArrived meneruskan jawaban unggah ulang ke yang menunggunya.
func retryArrived(v *events.MediaRetry) {
	retryMu.Lock()
	ch := retryWait[v.MessageID]
	retryMu.Unlock()
	if ch != nil {
		select {
		case ch <- v:
		default:
		}
	}
}

// askRetry meminta HP pengirim mengunggah medianya lagi, lalu mengembalikan alamat barunya.
func askRetry(cli *whatsmeow.Client, info *types.MessageInfo, key []byte) (string, error) {
	ch := make(chan *events.MediaRetry, 1)
	retryMu.Lock()
	retryWait[info.ID] = ch
	retryMu.Unlock()
	defer func() {
		retryMu.Lock()
		delete(retryWait, info.ID)
		retryMu.Unlock()
	}()
	ctx, cancel := context.WithTimeout(context.Background(), 25*time.Second)
	defer cancel()
	if err := cli.SendMediaRetryReceipt(ctx, info, key); err != nil {
		return "", err
	}
	select {
	case <-ctx.Done():
		return "", ctx.Err()
	case v := <-ch:
		out, err := whatsmeow.DecryptMediaRetryNotification(v, key)
		if err != nil {
			return "", err
		}
		if out.GetResult() != waMmsRetry.MediaRetryNotification_SUCCESS || out.GetDirectPath() == "" {
			return "", errors.New("medianya tidak diunggah lagi")
		}
		return out.GetDirectPath(), nil
	}
}
