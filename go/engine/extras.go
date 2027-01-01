package engine

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"math"
	"strconv"
	"strings"
	"time"

	"go.mau.fi/whatsmeow"
	"go.mau.fi/whatsmeow/proto/waE2E"
	"go.mau.fi/whatsmeow/types"
	"go.mau.fi/whatsmeow/types/events"
	"google.golang.org/protobuf/proto"
)

// Lokasi, kontak, polling, dan acara. Semuanya dikirim dari panel lampiran di chat.

const (
	pollMost    = 12
	pollAsk     = 255
	pollOption  = 100
	contactMost = 30
	eventName   = 100
	eventAbout  = 2000
)

func oneLine(s string, most int) string { return clip(strings.Join(strings.Fields(s), " "), most) }

/* ---------- Lokasi ---------- */

func (b *bridge) sendPlace(ctx context.Context, a chatArgs) (any, error) {
	if math.IsNaN(a.Lat) || math.IsNaN(a.Lon) || math.Abs(a.Lat) > 90 || math.Abs(a.Lon) > 180 || a.Lat == 0 && a.Lon == 0 {
		return nil, userError("Lokasinya belum ditemukan.")
	}
	ci, err := b.quoting(a)
	if err != nil {
		return nil, err
	}
	v := &waE2E.LocationMessage{DegreesLatitude: proto.Float64(a.Lat), DegreesLongitude: proto.Float64(a.Lon), ContextInfo: ci}
	if s := oneLine(a.Name, 120); s != "" {
		v.Name = proto.String(s)
	}
	if s := oneLine(a.Text, 240); s != "" {
		v.Address = proto.String(s)
	}
	return b.deliverChat(ctx, a.Chat, &waE2E.Message{LocationMessage: v})
}

/* ---------- Kontak ---------- */

var cardSafe = strings.NewReplacer(`\`, `\\`, ";", `\;`, ",", `\,`, "\n", " ", "\r", " ")

func (b *bridge) sendContacts(ctx context.Context, a chatArgs) (any, error) {
	if len(a.Members) > contactMost {
		return nil, userError("Paling banyak 30 kontak sekali kirim.")
	}
	var cards []*waE2E.ContactMessage
	for _, id := range a.Members {
		j, err := types.ParseJID(id)
		if err != nil {
			continue
		}
		if j = b.person1(j); j.Server != types.DefaultUserServer || j.User == "" {
			continue // nomornya disembunyikan WhatsApp, jadi tidak ada yang bisa dikirim
		}
		name := b.nameOf(j, "")
		if b.isMe(j) {
			name = oneLine(a.Name, 60)
		}
		if name == "" || name == "Tanpa nama" {
			name = "+" + j.User
		}
		s := cardSafe.Replace(name)
		cards = append(cards, &waE2E.ContactMessage{DisplayName: proto.String(name),
			Vcard: proto.String("BEGIN:VCARD\nVERSION:3.0\nN:;" + s + ";;;\nFN:" + s + "\nTEL;type=CELL;type=VOICE;waid=" + j.User + ":+" + j.User + "\nEND:VCARD")})
	}
	if len(cards) == 0 {
		return nil, userError("Nomor kontaknya tidak diketahui.")
	}
	ci, err := b.quoting(a)
	if err != nil {
		return nil, err
	}
	if len(cards) == 1 {
		cards[0].ContextInfo = ci
		return b.deliverChat(ctx, a.Chat, &waE2E.Message{ContactMessage: cards[0]})
	}
	return b.deliverChat(ctx, a.Chat, &waE2E.Message{ContactsArrayMessage: &waE2E.ContactsArrayMessage{DisplayName: proto.String(strconv.Itoa(len(cards)) + " kontak"), Contacts: cards, ContextInfo: ci}})
}

/* ---------- Polling ---------- */

// secret adalah kunci yang dipakai WhatsApp untuk menyandikan suara polling dan jawaban acara.
func secret() *waE2E.MessageContextInfo {
	k := make([]byte, 32)
	_, _ = rand.Read(k)
	return &waE2E.MessageContextInfo{MessageSecret: k}
}

func (b *bridge) sendPoll(ctx context.Context, a chatArgs) (any, error) {
	ask := oneLine(a.Text, pollAsk)
	if ask == "" {
		return nil, userError("Pertanyaannya masih kosong.")
	}
	had, list := map[string]bool{}, []*waE2E.PollCreationMessage_Option{}
	for _, o := range a.Options {
		if o = oneLine(o, pollOption); o == "" {
			continue
		}
		if had[strings.ToLower(o)] {
			return nil, userError("Ada pilihan yang sama persis.")
		}
		had[strings.ToLower(o)] = true
		list = append(list, &waE2E.PollCreationMessage_Option{OptionName: proto.String(o)})
	}
	if len(list) < 2 {
		return nil, userError("Isi paling sedikit dua pilihan.")
	}
	if len(list) > pollMost {
		return nil, userError("Paling banyak 12 pilihan.")
	}
	ci, err := b.quoting(a)
	if err != nil {
		return nil, err
	}
	most := uint32(1)
	if a.On {
		most = 0 // boleh memilih berapa saja
	}
	return b.deliverChat(ctx, a.Chat, &waE2E.Message{MessageContextInfo: secret(),
		PollCreationMessage: &waE2E.PollCreationMessage{Name: proto.String(ask), Options: list, SelectableOptionsCount: proto.Uint32(most), ContextInfo: ci}})
}

func pollOf(m *waE2E.Message) *waE2E.PollCreationMessage {
	for _, p := range []*waE2E.PollCreationMessage{m.GetPollCreationMessage(), m.GetPollCreationMessageV2(), m.GetPollCreationMessageV3(), m.GetPollCreationMessageV5(), m.GetPollCreationMessageV6()} {
		if p != nil {
			return p
		}
	}
	return nil
}

type pollRow struct {
	Many    bool        `json:"many,omitempty"`
	People  int         `json:"people"`
	Options []optionRow `json:"options"`
}

type optionRow struct {
	Name string   `json:"name"`
	N    int      `json:"n,omitempty"`
	Mine bool     `json:"mine,omitempty"`
	Who  []string `json:"who,omitempty"`
}

// choices membaca pilihan sebuah polling. Yang tercatat sebelum versi ini hanya punya tulisannya.
func choices(raw []byte, text string) *pollRow {
	m, p := &waE2E.Message{}, &pollRow{Options: []optionRow{}}
	if len(raw) > 0 && proto.Unmarshal(raw, m) == nil && pollOf(m) != nil {
		p.Many = pollOf(m).GetSelectableOptionsCount() != 1
		for _, o := range pollOf(m).GetOptions() {
			p.Options = append(p.Options, optionRow{Name: o.GetOptionName()})
		}
		return p
	}
	for i, l := range strings.Split(text, "\n") {
		if s, ok := strings.CutPrefix(l, "• "); ok && i > 0 {
			p.Options = append(p.Options, optionRow{Name: s})
		}
	}
	p.Many = true // tidak tercatat, jadi dianggap boleh lebih dari satu
	return p
}

// saveVote mencatat pilihan seseorang. Pilihan kosong berarti suaranya ditarik.
func (b *bridge) saveVote(room, id string, info types.MessageInfo, hashes [][]byte, at int64) {
	if room == "" || id == "" {
		return
	}
	sender, who := b.person1(info.Sender).String(), b.nameOf(info.Sender, info.PushName)
	if info.IsFromMe {
		sender, who = "aku", "Anda"
	}
	picked := []string{}
	for _, h := range hashes {
		picked = append(picked, hex.EncodeToString(h))
	}
	data, _ := json.Marshal(picked)
	x := b.view
	x.mu.Lock()
	defer x.mu.Unlock()
	// Riwayat bisa datang belakangan, jadi pilihan yang lebih baru tidak boleh ditimpa.
	if x.exec(`INSERT INTO votes(chat,id,sender,who,picked,at) VALUES(?,?,?,?,?,?)
		ON CONFLICT(chat,id,sender) DO UPDATE SET who=excluded.who, picked=excluded.picked, at=excluded.at WHERE excluded.at>=votes.at`, room, id, sender, who, string(data), at) > 0 {
		x.changed(room)
	}
}

// voted menerima suara baru yang masih tersandi.
func (b *bridge) voted(room string, v *events.Message) {
	p := v.Message.GetPollUpdateMessage()
	if b.line.vote == nil {
		return
	}
	out, err := b.line.vote(v)
	if err != nil {
		logs.add("Suara polling tidak bisa dibuka, " + err.Error())
		return
	}
	at := p.GetSenderTimestampMS()
	if at == 0 {
		at = v.Info.Timestamp.UnixMilli()
	}
	b.saveVote(room, p.GetPollCreationMessageKey().GetID(), v.Info, out.GetSelectedOptions(), at)
}

// votesOf mengambil suara yang ikut di riwayat.
func (b *bridge) votesOf(room string, chat types.JID, m *webMessage) {
	for _, u := range m.GetPollUpdates() {
		if u.GetVote() == nil {
			continue
		}
		k := u.GetPollUpdateMessageKey()
		info := types.MessageInfo{MessageSource: types.MessageSource{Chat: chat, Sender: chat, IsFromMe: k.GetFromMe()}}
		if j, err := types.ParseJID(k.GetParticipant()); err == nil && j.User != "" {
			info.Sender = j
		}
		if !info.IsFromMe && info.Sender.Server == types.GroupServer {
			continue
		}
		b.saveVote(room, m.GetKey().GetID(), info, u.GetVote().GetSelectedOptions(), u.GetSenderTimestampMS())
	}
}

// fillPolls melengkapi polling dan acara dengan pilihan, suara, dan rinciannya.
func (x *inbox) fillPolls(room string, msgs []msgRow, at map[string]int) {
	rows, err := x.db.Query(`SELECT id,kind,text,raw FROM msgs WHERE chat=? AND kind IN('polling','acara')`, room)
	if err != nil {
		return
	}
	for rows.Next() {
		var id, kind, text string
		var raw []byte
		if rows.Scan(&id, &kind, &text, &raw) != nil {
			continue
		}
		i, ok := at[id]
		if !ok {
			continue
		}
		if kind == "acara" {
			msgs[i].Event = eventOf(raw)
		} else {
			msgs[i].Poll = choices(raw, text)
		}
	}
	rows.Close()
	rows, err = x.db.Query(`SELECT id,sender,who,picked FROM votes WHERE chat=? ORDER BY at`, room)
	if err != nil {
		return
	}
	defer rows.Close()
	for rows.Next() {
		var id, sender, who, data string
		var picked []string
		if rows.Scan(&id, &sender, &who, &data) != nil || json.Unmarshal([]byte(data), &picked) != nil {
			continue
		}
		i, ok := at[id]
		if !ok || msgs[i].Poll == nil || len(picked) == 0 {
			continue
		}
		p, any := msgs[i].Poll, false
		for k := range p.Options {
			o := &p.Options[k]
			sum := hex.EncodeToString(whatsmeow.HashPollOptions([]string{o.Name})[0])
			for _, h := range picked {
				if h == sum {
					o.N, o.Who, o.Mine, any = o.N+1, append(o.Who, who), o.Mine || sender == "aku", true
					break
				}
			}
		}
		if any {
			p.People++
		}
	}
}

// castVote mengirim pilihanmu. Setiap kali dikirim, pilihan yang lama diganti seluruhnya.
func (b *bridge) castVote(ctx context.Context, a chatArgs) (any, error) {
	s, err := b.view.find(a.Chat, a.ID)
	if err != nil {
		return nil, err
	}
	if s.Kind != "polling" || s.Del > 0 {
		return nil, userError("Polling ini sudah tidak bisa dipilih.")
	}
	p := choices(s.raw, s.Text)
	if !p.Many && len(a.Options) > 1 {
		return nil, userError("Cuma boleh memilih satu.")
	}
	for _, want := range a.Options {
		ok := false
		for _, o := range p.Options {
			ok = ok || o.Name == want
		}
		if !ok {
			return nil, userError("Pilihannya tidak ada di polling ini.")
		}
	}
	to, err := b.view.address(a.Chat)
	if err != nil {
		return nil, err
	}
	who, err := types.ParseJID(s.Sender)
	if err != nil {
		return nil, err
	}
	if b.line.cast == nil {
		return nil, errOffline
	}
	info := types.MessageInfo{ID: s.ID, MessageSource: types.MessageSource{Chat: to, Sender: who, IsFromMe: s.Mine, IsGroup: to.Server == types.GroupServer}}
	m, err := b.line.cast(ctx, &info, a.Options)
	if errors.Is(err, whatsmeow.ErrOriginalMessageSecretNotFound) {
		return nil, userError("Kunci polling ini tidak sampai ke MhyWa, jadi memilihnya lewat WhatsApp di HP utama.")
	}
	if err == nil {
		_, err = b.wa.SendMessage(ctx, to, m)
	}
	if err != nil {
		logs.add("Suara polling gagal terkirim, " + err.Error())
		return nil, userError("Pilihannya gagal terkirim, coba lagi.")
	}
	b.saveVote(a.Chat, s.ID, types.MessageInfo{MessageSource: types.MessageSource{IsFromMe: true}}, whatsmeow.HashPollOptions(a.Options), b.now().UnixMilli())
	return true, nil
}

/* ---------- Acara ---------- */

type eventRow struct {
	About string `json:"about,omitempty"`
	Place string `json:"place,omitempty"`
	Start int64  `json:"start,omitempty"`
	End   int64  `json:"end,omitempty"`
	Off   bool   `json:"off,omitempty"` // dibatalkan
}

func eventOf(raw []byte) *eventRow {
	m := &waE2E.Message{}
	if len(raw) == 0 || proto.Unmarshal(raw, m) != nil || m.EventMessage == nil {
		return nil
	}
	v := m.EventMessage
	place := oneLine(v.GetLocation().GetName(), 200)
	if place == "" {
		place = oneLine(v.GetLocation().GetAddress(), 200)
	}
	return &eventRow{About: clip(strings.TrimSpace(v.GetDescription()), eventAbout), Place: place, Start: seconds(v.GetStartTime()), End: seconds(v.GetEndTime()), Off: v.GetIsCanceled()}
}

// seconds menerima waktu dalam detik atau milidetik, karena keduanya pernah dipakai pengirim.
func seconds(t int64) int64 {
	if t > 1e11 {
		return t / 1000
	}
	return t
}

// describeEvent menyimpan acara apa adanya, tanpa kutipan dan cuplikan petanya.
func describeEvent(m *waE2E.Message) slip {
	v := proto.Clone(m.EventMessage).(*waE2E.EventMessage)
	v.ContextInfo = nil
	if v.Location != nil {
		v.Location.JPEGThumbnail, v.Location.ContextInfo = nil, nil
	}
	e := slip{kind: "acara", text: oneLine(v.GetName(), eventName)}
	e.raw, _ = proto.Marshal(&waE2E.Message{EventMessage: v})
	return e
}

func (b *bridge) sendEvent(ctx context.Context, a chatArgs) (any, error) {
	name := oneLine(a.Name, eventName)
	if name == "" {
		return nil, userError("Nama acaranya masih kosong.")
	}
	if a.Start <= 0 {
		return nil, userError("Isi dulu waktu mulainya.")
	}
	if a.Start < b.now().Add(-5*time.Minute).Unix() {
		return nil, userError("Waktu mulainya sudah lewat.")
	}
	if a.End != 0 && a.End <= a.Start {
		return nil, userError("Waktu selesainya harus sesudah waktu mulai.")
	}
	ci, err := b.quoting(a)
	if err != nil {
		return nil, err
	}
	v := &waE2E.EventMessage{Name: proto.String(name), StartTime: proto.Int64(a.Start), IsCanceled: proto.Bool(false), ExtraGuestsAllowed: proto.Bool(false), ContextInfo: ci}
	if s := clip(strings.TrimSpace(a.Text), eventAbout); s != "" {
		v.Description = proto.String(s)
	}
	if a.End > 0 {
		v.EndTime = proto.Int64(a.End)
	}
	if s := oneLine(a.Place, 200); s != "" {
		v.Location = &waE2E.LocationMessage{Name: proto.String(s), DegreesLatitude: proto.Float64(a.Lat), DegreesLongitude: proto.Float64(a.Lon)}
	}
	return b.deliverChat(ctx, a.Chat, &waE2E.Message{MessageContextInfo: secret(), EventMessage: v})
}

// eventEdited mengganti isi acara yang diubah atau dibatalkan pembuatnya.
func (x *inbox) eventEdited(room, id string, info types.MessageInfo, m *waE2E.Message) {
	if id == "" || m.GetEventMessage() == nil {
		return
	}
	e := describeEvent(m)
	x.mu.Lock()
	defer x.mu.Unlock()
	mine := flagInt(info.IsFromMe)
	if x.exec(`UPDATE msgs SET text=?, raw=?, edited=1 WHERE chat=? AND id=? AND kind='acara' AND del=0 AND mine=? AND (mine=1 OR sender=?)`, e.text, e.raw, room, id, mine, info.Sender.ToNonAD().String()) > 0 {
		x.changed(room)
	}
}
