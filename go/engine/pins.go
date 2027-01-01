package engine

import (
	"context"
	"database/sql"
	"os"
	"path/filepath"
	"time"

	"go.mau.fi/whatsmeow/proto/waCommon"
	"go.mau.fi/whatsmeow/proto/waE2E"
	"go.mau.fi/whatsmeow/proto/waWeb"
	"go.mau.fi/whatsmeow/types"
	"google.golang.org/protobuf/proto"
)

// Sematan ada dua macam, yaitu chat yang ditaruh di atas daftar, dan pesan yang ditaruh di atas isi chatnya.

const pinLongest = 30 * 24 * time.Hour // batas terlama di WhatsApp, dipakai bila lamanya tidak disebut

/* ---------- Chat yang disematkan ---------- */

// roomOf mencari obrolan yang sudah ada untuk alamat ini. Satu orang bisa disebut dengan nomor atau dengan LID.
func (b *bridge) roomOf(j types.JID) string {
	room := b.roomKey(types.MessageInfo{MessageSource: types.MessageSource{Chat: j}})
	if room == "" || j.Server != types.DefaultUserServer || b.view.hasRoom(room) {
		return room
	}
	if lid := b.lidOf(j); lid.User != "" && b.view.hasRoom(lid.ToNonAD().String()) {
		return lid.ToNonAD().String()
	}
	return room
}

func (x *inbox) hasRoom(room string) bool {
	var yes int
	return x.db.QueryRow(`SELECT 1 FROM chats WHERE jid=?`, room).Scan(&yes) == nil
}

// saved menggabungkan pengaturan obrolan yang tersimpan atas nama nomor dan atas nama LID.
func (b *bridge) saved(chat types.JID) (s types.LocalChatSettings) {
	if b.line.settings == nil {
		return s
	}
	all := []types.JID{chat.ToNonAD()}
	if pn := b.person1(chat); pn != all[0] {
		all = append(all, pn)
	}
	if chat.Server == types.DefaultUserServer {
		if lid := b.lidOf(chat); lid.User != "" {
			all = append(all, lid.ToNonAD())
		}
	}
	for _, j := range all {
		if one := b.line.settings(j); one.Found {
			s.Found, s.Pinned, s.Archived = true, s.Pinned || one.Pinned, s.Archived || one.Archived
			if one.MutedUntil.After(s.MutedUntil) {
				s.MutedUntil = one.MutedUntil
			}
		}
	}
	return s
}

// pinRoom menaruh atau melepas satu chat dari atas daftar. Sematan bisa datang sebelum pesannya, jadi barisnya dibuat
// asal namanya sudah diketahui.
func (b *bridge) pinRoom(j types.JID, on bool) {
	x, room := b.view, b.roomOf(j)
	if room == "" || x.isCommunity(j) {
		return
	}
	if on && !x.hasRoom(room) && j.Server != types.GroupServer {
		name := b.nameOf(j, "")
		if name == "Tanpa nama" {
			return // disusulkan ensure saat pesannya masuk
		}
		x.mu.Lock()
		x.exec(`INSERT OR IGNORE INTO chats(jid,raw,name) VALUES(?,?,?)`, room, j.ToNonAD().String(), name)
		x.mu.Unlock()
	}
	x.mu.Lock()
	defer x.mu.Unlock()
	if x.exec(`UPDATE chats SET pinned=? WHERE jid=? AND pinned<>?`, flagInt(on), room, flagInt(on)) > 0 {
		x.version.Add(1)
	}
}

// savedSettings membaca semua pengaturan obrolan dari catatan sesi WhatsApp.
func savedSettings(dir string) map[types.JID]types.LocalChatSettings {
	path := filepath.Join(dir, "wa.db")
	if _, err := os.Stat(path); err != nil {
		return nil
	}
	db, err := sql.Open("sqlite3", "file:"+path+"?mode=ro&_busy_timeout=5000")
	if err != nil {
		return nil
	}
	defer db.Close()
	rows, err := db.Query(`SELECT chat_jid, pinned, archived FROM whatsmeow_chat_settings WHERE pinned OR archived`)
	if err != nil {
		logs.add("Catatan sematan tidak bisa dibaca, " + err.Error())
		return nil
	}
	defer rows.Close()
	out := map[types.JID]types.LocalChatSettings{}
	for rows.Next() {
		var id string
		s := types.LocalChatSettings{Found: true}
		if rows.Scan(&id, &s.Pinned, &s.Archived) != nil {
			continue
		}
		if j, err := types.ParseJID(id); err == nil && j.User != "" {
			out[j] = s
		}
	}
	return out
}

// learnSettings mencocokkan sematan dan arsip dengan HP utama. Dikerjakan sekali untuk chat yang sudah ada, karena versi
// lama aplikasi ini pernah menghapus tandanya saat riwayat masuk.
func (b *bridge) learnSettings() {
	x := b.view
	if b.line.saved == nil || x.meta("sematan") != "" {
		return
	}
	var had int
	_ = x.db.QueryRow(`SELECT COUNT(*) FROM chats WHERE at>0`).Scan(&had)
	if had == 0 { // baru ditautkan, tandanya ikut datang sendiri
		x.setMeta("sematan", "1")
		x.setMeta("stiker", "1")
		return
	}
	pinned := func(all map[types.JID]types.LocalChatSettings) (n int) {
		for _, s := range all {
			n += flagInt(s.Pinned)
		}
		return n
	}
	all := b.line.saved()
	if pinned(all) == 0 && b.line.resync != nil {
		if err := b.line.resync(); err != nil {
			logs.add("Sematan gagal diminta, dicoba lagi nanti, " + err.Error())
			return
		}
		all = b.line.saved()
	}
	for j, s := range all {
		if s.Pinned {
			b.pinRoom(j, true)
		}
		if s.Archived {
			x.mu.Lock()
			x.exec(`UPDATE chats SET archived=1 WHERE jid=?`, b.roomKey(types.MessageInfo{MessageSource: types.MessageSource{Chat: j}}))
			x.version.Add(1)
			x.mu.Unlock()
		}
	}
	x.setMeta("sematan", "1")
}

// chatPin menyematkan atau melepas chat, di sini dan di HP utama.
func (b *bridge) chatPin(a chatArgs) error {
	to, err := b.view.address(a.Chat)
	if err != nil {
		return err
	}
	if b.line.pin == nil {
		return errOffline
	}
	if err := b.line.pin(to, a.On); err != nil {
		logs.add("Sematan gagal dikirim, " + err.Error())
		return userError("Sematannya gagal disimpan, coba lagi.")
	}
	b.pinRoom(to, a.On)
	return nil
}

/* ---------- Pesan yang disematkan ---------- */

type pinRow struct {
	ID    string `json:"id"`
	Who   string `json:"who"` // yang menulis pesannya
	Mine  bool   `json:"mine,omitempty"`
	Text  string `json:"text"`
	Until int64  `json:"until"`
}

// setPin mencatat sematan pesan. Kabar yang lebih lama daripada yang sudah tercatat diabaikan, karena riwayat datang
// dari yang terbaru. Hasilnya benar bila memang ada yang berubah.
func (x *inbox) setPin(room, id string, on bool, at, until int64) bool {
	if room == "" || room == statusRoom || id == "" {
		return false
	}
	x.mu.Lock()
	defer x.mu.Unlock()
	n := x.exec(`INSERT INTO pins(chat,id,live,at,until) VALUES(?1,?2,?3,?4,?5)
		ON CONFLICT(chat,id) DO UPDATE SET live=?3, at=?4, until=?5 WHERE ?4>=at AND (live<>?3 OR until<>?5)`, room, id, flagInt(on), at, until)
	if n > 0 {
		x.changed(room)
	}
	return n > 0
}

// pinnedMessage menerima kabar sematan pesan, lalu menulis keterangannya di dalam chat seperti di WhatsApp.
func (b *bridge) pinnedMessage(room string, info types.MessageInfo, m *waE2E.Message) {
	p := m.PinInChatMessage
	on := p.GetType() == waE2E.PinInChatMessage_PIN_FOR_ALL
	if !on && p.GetType() != waE2E.PinInChatMessage_UNPIN_FOR_ALL {
		return
	}
	at := p.GetSenderTimestampMS() / 1000
	if at <= 0 {
		at = info.Timestamp.Unix()
	}
	if !b.view.setPin(room, p.GetKey().GetID(), on, at, pinUntil(at, m.GetMessageContextInfo().GetMessageAddOnDurationInSecs())) || !on || info.ID == "" {
		return
	}
	who := "Anda"
	if !info.IsFromMe {
		who = b.nameOf(info.Sender, info.PushName)
	}
	b.put(room, info, &waE2E.Message{}, slip{kind: "info", text: who + " menyematkan pesan"}, false)
}

func pinUntil(at int64, secs uint32) int64 {
	if secs == 0 {
		return at + int64(pinLongest/time.Second)
	}
	return at + int64(secs)
}

// pinsOf mengambil sematan dari satu pesan riwayat. HP utama menaruhnya sebagai keterangan pada pesan itu.
func (b *bridge) pinsOf(room string, w *webMessage) {
	note := func(p *waE2E.PinInChatMessage, at int64, secs uint32) {
		id := p.GetKey().GetID()
		if id == "" {
			id = w.GetKey().GetID()
		}
		if p.GetSenderTimestampMS() > 0 {
			at = p.GetSenderTimestampMS()
		}
		if p.GetType() != waE2E.PinInChatMessage_UNKNOWN_TYPE {
			b.view.setPin(room, id, p.GetType() == waE2E.PinInChatMessage_PIN_FOR_ALL, at/1000, pinUntil(at/1000, secs))
		}
	}
	for _, a := range w.GetMessageAddOns() {
		if a.GetMessageAddOnType() == waWeb.MessageAddOn_PIN_IN_CHAT {
			note(a.GetMessageAddOn().GetPinInChatMessage(), a.GetSenderTimestampMS(), a.GetAddOnContextInfo().GetMessageAddOnDurationInSecs())
		}
	}
	if p := w.GetPinInChat(); p != nil {
		note(&waE2E.PinInChatMessage{Key: p.GetKey(), Type: waE2E.PinInChatMessage_Type(p.GetType()).Enum(), SenderTimestampMS: p.SenderTimestampMS},
			p.GetServerTimestampMS(), p.GetMessageAddOnContextInfo().GetMessageAddOnDurationInSecs())
	}
}

// pins adalah pesan yang masih disematkan di satu chat, terbaru lebih dulu.
func (x *inbox) pins(room string) []pinRow {
	out := []pinRow{}
	rows, err := x.db.Query(`SELECT p.id, p.until, IFNULL(m.who,''), IFNULL(m.mine,0), IFNULL(m.kind,''), IFNULL(m.text,''), IFNULL(m.name,'')
		FROM pins p LEFT JOIN msgs m ON m.chat=p.chat AND m.id=p.id
		WHERE p.chat=? AND p.live=1 AND p.until>? AND IFNULL(m.del,0)=0 ORDER BY p.at DESC LIMIT 10`, room, time.Now().Unix())
	if err != nil {
		return out
	}
	defer rows.Close()
	for rows.Next() {
		var p pinRow
		var e slip
		if rows.Scan(&p.ID, &p.Until, &p.Who, &p.Mine, &e.kind, &e.text, &e.name) == nil {
			p.Text = short(e, 160)
			out = append(out, p)
		}
	}
	return out
}

// chatPinMessage menyematkan atau melepas satu pesan untuk semua orang di chat itu.
func (b *bridge) chatPinMessage(ctx context.Context, a chatArgs) error {
	s, err := b.view.find(a.Chat, a.ID)
	if err != nil {
		return err
	}
	if a.On && (s.Del > 0 || a.Chat == statusRoom) {
		return userError("Pesan ini tidak bisa disematkan.")
	}
	to, err := b.view.address(a.Chat)
	if err != nil {
		return err
	}
	at, secs := b.now(), uint32(0)
	key := &waCommon.MessageKey{RemoteJID: proto.String(to.String()), FromMe: proto.Bool(s.Mine), ID: proto.String(s.ID)}
	if !s.Mine && to.Server == types.GroupServer {
		key.Participant = proto.String(s.Sender)
	}
	kind := waE2E.PinInChatMessage_UNPIN_FOR_ALL
	if a.On {
		kind, secs = waE2E.PinInChatMessage_PIN_FOR_ALL, uint32(min(max(a.Secs, 3600), int(pinLongest/time.Second)))
	}
	m := &waE2E.Message{
		PinInChatMessage:   &waE2E.PinInChatMessage{Key: key, Type: kind.Enum(), SenderTimestampMS: proto.Int64(at.UnixMilli())},
		MessageContextInfo: &waE2E.MessageContextInfo{MessageAddOnDurationInSecs: proto.Uint32(secs)},
	}
	res, err := b.wa.SendMessage(ctx, to, m)
	if err != nil {
		logs.add("Sematan pesan gagal dikirim, " + err.Error())
		return userError("Pesannya gagal disematkan, coba lagi.")
	}
	b.recordSent(to, res.ID, m)
	return nil
}
