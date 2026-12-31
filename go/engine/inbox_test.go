package engine

import (
	"database/sql"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"google.golang.org/protobuf/proto"

	"go.mau.fi/whatsmeow"
	"go.mau.fi/whatsmeow/proto/waCommon"
	"go.mau.fi/whatsmeow/proto/waE2E"
	"go.mau.fi/whatsmeow/proto/waHistorySync"
	"go.mau.fi/whatsmeow/proto/waWeb"
	"go.mau.fi/whatsmeow/types"
	"go.mau.fi/whatsmeow/types/events"
)

// Tidak ada yang dibalas sendiri, apa pun isi pesannya.
func TestPesanMasukTidakDibalas(t *testing.T) {
	r := newChatRig(t)
	r.learnGroups()
	r.come(group, sari, "A1", false, text("besok kumpul jam berapa"))
	r.come(sari, sari, "A2", false, text("!ai apa itu relay"))
	r.come(group, me, "A3", true, text("!menu"))
	if len(r.wa.sent) != 0 || len(r.wa.reactions) != 0 {
		t.Fatal("ada yang terkirim tanpa diminta", r.wa.sent, r.wa.reactions)
	}
	list := r.msgs(group)
	if len(list) != 2 || list[0].Who != "Sari Dewi" || list[0].Mine || list[1].Who != "Anda" || !list[1].Mine || list[1].Text != "!menu" {
		t.Fatalf("%+v", list)
	}
	for _, c := range r.chats() {
		if c.Name == "Kelas E1" && (!c.Group || c.Unread != 0) || c.Name == "Sari Dewi" && c.Unread != 1 {
			t.Fatalf("%+v", c)
		}
	}
}

func TestBalasDariTampilanChat(t *testing.T) {
	r := newChatRig(t)
	r.come(sari, sari, "B1", false, text("lagi di mana"))
	if c := r.chats(); len(c) != 1 || c[0].Unread != 1 || c[0].Name != "Sari Dewi" || c[0].Last != "lagi di mana" {
		t.Fatalf("%+v", c)
	}
	r.wa.sent = nil
	if err := r.call("send", map[string]any{"chat": sari.String(), "text": " di kampus ", "quote": "B1"}, nil); err != nil {
		t.Fatal(err)
	}
	if len(r.wa.sent) != 1 || textOf(r.wa.sent[0]) != "di kampus" || r.wa.sent[0].ExtendedTextMessage.ContextInfo.GetStanzaID() != "B1" {
		t.Fatal(r.wa.sent)
	}
	list := r.msgs(sari)
	if m := list[len(list)-1]; !m.Mine || m.Who != "Anda" || m.QuoteText != "lagi di mana" || m.QuoteWho != "Sari Dewi" || m.State != 1 {
		t.Fatalf("%+v", m)
	}
	if c := r.chats(); c[0].Unread != 0 {
		t.Fatal("dibalas berarti sudah dibaca", c)
	}

	// Yang gagal terkirim tidak ikut tercatat.
	r.wa.fail = errors.New("putus")
	if err := r.call("send", map[string]any{"chat": sari.String(), "text": "halo"}, nil); err == nil || len(r.msgs(sari)) != 2 {
		t.Fatal(err)
	}
	r.wa.fail = nil
	for _, bad := range []map[string]any{{"chat": sari.String(), "text": "  "}, {"chat": "rusak", "text": "halo"}, {"chat": statusRoom + "@newsletter", "text": "halo"}} {
		if r.call("send", bad, nil) == nil {
			t.Error("harusnya ditolak", bad)
		}
	}
	if _, err := chatDo(r.view, nil, false, "send", chatArgs{Chat: sari.String(), Text: "a"}); err != errOffline {
		t.Fatal(err)
	}
}

func TestMediaHanyaDiunduhSaatDiminta(t *testing.T) {
	r := newChatRig(t)
	r.wa.files["/f"] = []byte("isi foto")
	r.come(sari, sari, "C1", false, &waE2E.Message{ImageMessage: &waE2E.ImageMessage{DirectPath: proto.String("/f"), Mimetype: proto.String("image/jpeg"),
		Caption: proto.String("lihat ini"), FileLength: proto.Uint64(8), JPEGThumbnail: []byte("kecil"), Width: proto.Uint32(4), Height: proto.Uint32(3)}})
	folder := filepath.Join(r.dir, "media")
	if _, err := os.Stat(folder); !os.IsNotExist(err) || r.fetched != 0 {
		t.Fatal("tidak boleh ada yang terunduh sendiri")
	}
	m := r.msgs(sari)[0]
	if m.Kind != "foto" || m.Text != "lihat ini" || m.Thumb == "" || m.File != "" || m.Size != 8 || m.W != 4 {
		t.Fatalf("%+v", m)
	}
	var got struct{ File string }
	for range 2 {
		if err := r.call("download", map[string]any{"chat": sari.String(), "id": "C1"}, &got); err != nil {
			t.Fatal(err)
		}
	}
	if data, _ := os.ReadFile(filepath.Join(folder, got.File)); string(data) != "isi foto" || r.fetched != 1 || !strings.HasSuffix(got.File, ".jpg") {
		t.Fatal(got, r.fetched)
	}
	var use struct{ Media, Files, Messages int64 }
	_ = r.call("usage", nil, &use)
	if use.Media != 8 || use.Files != 1 || use.Messages != 1 {
		t.Fatalf("%+v", use)
	}
	_ = r.call("clearMedia", nil, &use)
	if use.Media != 0 || r.msgs(sari)[0].File != "" {
		t.Fatal(use)
	}
	// Berkas yang sudah dibuang server dijelaskan, tanpa meninggalkan sisa.
	r.fetchErr = whatsmeow.ErrMediaDownloadFailedWith410
	if err := r.call("download", map[string]any{"chat": sari.String(), "id": "C1"}, nil); err == nil || !strings.Contains(err.Error(), "dihapus dari server") {
		t.Fatal(err)
	}
	if left, _ := os.ReadDir(folder); len(left) != 0 {
		t.Fatal(left)
	}
}

func TestKirimBerkasDariTampilanChat(t *testing.T) {
	r := newChatRig(t)
	r.come(sari, sari, "D1", false, text("kirim fotonya dong"))
	dir := filepath.Join(r.dir, "kirim")
	_ = os.MkdirAll(dir, 0o700)
	put := func(name string, data []byte) { _ = os.WriteFile(filepath.Join(dir, name), data, 0o600) }
	put("a", jpg(64, 32))
	put("b", []byte("%PDF"))
	r.wa.sent = nil
	if err := r.call("sendFile", map[string]any{"chat": sari.String(), "file": "a", "name": "a.jpg", "mime": "image/jpeg", "text": "nih"}, nil); err != nil {
		t.Fatal(err)
	}
	if err := r.call("sendFile", map[string]any{"chat": sari.String(), "file": "b", "name": "tugas.pdf", "mime": "application/pdf"}, nil); err != nil {
		t.Fatal(err)
	}
	if i := r.wa.sent[0].ImageMessage; i.GetCaption() != "nih" || i.GetWidth() != 64 || r.wa.sent[1].DocumentMessage.GetFileName() != "tugas.pdf" {
		t.Fatal(r.wa.sent)
	}
	if left, _ := os.ReadDir(dir); len(left) != 0 {
		t.Fatal("salinannya harus dihapus sesudah terkirim", left)
	}
	// Berkas lain di dalam aplikasi, misalnya sesi WhatsApp, tidak bisa ikut terkirim.
	_ = os.WriteFile(filepath.Join(r.dir, "wa.db"), []byte("rahasia"), 0o600)
	if r.call("sendFile", map[string]any{"chat": sari.String(), "file": "../wa.db", "mime": "text/plain"}, nil) == nil {
		t.Fatal("jalur di luar folder kirim harus ditolak")
	}
	if _, err := os.Stat(filepath.Join(r.dir, "wa.db")); err != nil {
		t.Fatal("berkasnya tidak boleh ikut terhapus")
	}
}

func TestPesanDitarikDiubahDireaksi(t *testing.T) {
	r := newChatRig(t)
	key := func(id string, own bool, who types.JID) *waCommon.MessageKey {
		return &waCommon.MessageKey{ID: &id, FromMe: &own, Participant: proto.String(who.String())}
	}
	r.come(group, sari, "E1", false, text("salah ketik"))
	r.come(group, sari, "E2", false, text("rahasia"))
	r.come(group, sari, "X1", false, &waE2E.Message{ReactionMessage: &waE2E.ReactionMessage{Key: key("E1", false, sari), Text: proto.String("😂")}})
	edit := func(sender types.JID, to string) {
		r.record(&events.Message{Info: types.MessageInfo{ID: "X2", Timestamp: r.now(), MessageSource: types.MessageSource{Chat: group, Sender: sender, IsGroup: true}},
			Message: &waE2E.Message{ProtocolMessage: &waE2E.ProtocolMessage{Type: waE2E.ProtocolMessage_MESSAGE_EDIT.Enum(), Key: key("E1", false, sari), EditedMessage: text(to)}}}, true)
	}
	edit(sari, "sudah betul")
	edit(types.NewJID("628333", types.DefaultUserServer), "dipalsukan")
	r.come(group, sari, "X3", false, &waE2E.Message{ProtocolMessage: &waE2E.ProtocolMessage{Type: waE2E.ProtocolMessage_REVOKE.Enum(), Key: key("E2", false, sari)}})
	list := r.msgs(group)
	if len(list) != 2 || list[0].Text != "sudah betul" || !list[0].Edited || len(list[0].Reacts) != 1 || list[0].Reacts[0].Who != "Sari Dewi" {
		t.Fatalf("%+v", list)
	}
	// Yang ditarik tetap terbaca di aplikasi dengan tandanya.
	if list[1].Del != 1 || list[1].Text != "rahasia" {
		t.Fatalf("%+v", list[1])
	}
	if c := r.chats()[0]; c.Del != 1 || c.Last != "rahasia" {
		t.Fatalf("%+v", c)
	}
	admin := types.NewJID("628444", types.DefaultUserServer)
	r.come(group, sari, "E9", false, text("kena hapus admin"))
	r.come(group, admin, "X9", false, &waE2E.Message{ProtocolMessage: &waE2E.ProtocolMessage{Type: waE2E.ProtocolMessage_REVOKE.Enum(), Key: key("E9", false, sari)}})
	if m := r.msgs(group)[2]; m.Del != 2 || m.Text != "kena hapus admin" {
		t.Fatalf("%+v", m)
	}

	// Pesan sendiri bisa ditarik dari aplikasi, pesan orang lain tidak.
	r.come(group, me, "E3", true, text("dari HP utama"))
	if err := r.call("revoke", map[string]any{"chat": group.String(), "id": "E3"}, nil); err != nil || r.msgs(group)[3].Del != 1 {
		t.Fatal(err)
	}
	if r.call("revoke", map[string]any{"chat": group.String(), "id": "E1"}, nil) == nil {
		t.Fatal("pesan orang lain tidak bisa ditarik")
	}
	if err := r.call("react", map[string]any{"chat": group.String(), "id": "E1", "emoji": "👍"}, nil); err != nil {
		t.Fatal(err)
	}
	if got := r.msgs(group)[0].Reacts; len(got) != 2 || got[1].Who != "Anda" && got[0].Who != "Anda" {
		t.Fatalf("%+v", got)
	}
}

func TestStatusDanSekaliLihat(t *testing.T) {
	r := newChatRig(t)
	st := types.StatusBroadcastJID
	bg := uint32(0xFF123456)
	r.come(st, sari, "S1", false, &waE2E.Message{ExtendedTextMessage: &waE2E.ExtendedTextMessage{Text: proto.String("liburan"), BackgroundArgb: &bg}})
	r.come(st, sari, "S2", false, &waE2E.Message{VideoMessage: &waE2E.VideoMessage{DirectPath: proto.String("/v"), Mimetype: proto.String("video/mp4"), Seconds: proto.Uint32(9)}})
	r.come(sari, sari, "O1", false, &waE2E.Message{ImageMessage: &waE2E.ImageMessage{DirectPath: proto.String("/r"), ViewOnce: proto.Bool(true), JPEGThumbnail: []byte("intip")}})
	var out struct{ People []statusRow }
	get := func() {
		out.People = nil
		if err := r.call("statuses", nil, &out); err != nil {
			t.Fatal(err)
		}
	}
	get()
	if len(out.People) != 1 || out.People[0].Fresh != 2 || out.People[0].Who != "Sari Dewi" || len(out.People[0].Status) != 2 || out.People[0].Status[0].Bg != int64(bg) || out.People[0].Chat != sari.String() {
		t.Fatalf("%+v", out)
	}
	_ = r.call("seen", map[string]any{"chat": statusRoom, "id": "S1"}, nil)
	if get(); out.People[0].Fresh != 1 || len(r.read) != 0 {
		t.Fatal("tanda dibaca bawaannya tidak dikirim", r.read)
	}
	_ = Configure(`{"chatRead":true}`)
	_ = r.call("seen", map[string]any{"chat": statusRoom, "id": "S2"}, nil)
	_ = r.call("open", map[string]any{"chat": sari.String()}, nil)
	if strings.Join(r.read, " ") != "S2 O1" {
		t.Fatal(r.read)
	}
	once := r.msgs(sari)[0]
	if once.Kind != "sekali" || once.Thumb != "" || r.call("download", map[string]any{"chat": sari.String(), "id": "O1"}, nil) == nil {
		t.Fatalf("media sekali lihat tidak boleh bisa dibuka %+v", once)
	}
	if err := r.call("send", map[string]any{"chat": sari.String(), "text": "seru banget", "quote": "S1", "quoteIn": statusRoom}, nil); err != nil {
		t.Fatal(err)
	}
	if ci := r.wa.sent[len(r.wa.sent)-1].ExtendedTextMessage.ContextInfo; ci.GetRemoteJID() != "status@broadcast" || ci.GetStanzaID() != "S1" {
		t.Fatal(ci)
	}
	id := "S2"
	r.come(st, sari, "X5", false, &waE2E.Message{ProtocolMessage: &waE2E.ProtocolMessage{Type: waE2E.ProtocolMessage_REVOKE.Enum(), Key: &waCommon.MessageKey{ID: &id}}})
	if get(); len(out.People[0].Status) != 2 || out.People[0].Status[1].Del != 1 || out.People[0].Status[0].Del != 0 {
		t.Fatal("status yang dihapus harus tetap ada dengan tandanya")
	}
	r.come(st, sari, "S3", false, text("sebentar saja"))
	id3 := "S3"
	r.come(st, sari, "X6", false, &waE2E.Message{ProtocolMessage: &waE2E.ProtocolMessage{Type: waE2E.ProtocolMessage_REVOKE.Enum(), Key: &waCommon.MessageKey{ID: &id3}}})
	_ = r.call("seen", map[string]any{"chat": statusRoom, "id": "S3"}, nil)
	if get(); !out.People[0].Status[2].Seen || strings.Join(r.read, " ") != "S2 O1" {
		t.Fatal("status yang sudah dihapus tidak dikirimi tanda dilihat", r.read)
	}
	for _, c := range r.chats() {
		if c.ID == statusRoom {
			t.Fatal("status tidak ikut daftar chat")
		}
	}
	// Status hilang sesudah sehari.
	now := r.now()
	r.view.mu.Lock()
	r.view.tidy(now.Add(25 * time.Hour))
	r.view.mu.Unlock()
	if get(); len(out.People) != 0 {
		t.Fatal(out)
	}
}

func TestCentangLIDDanPesanSementara(t *testing.T) {
	r := newChatRig(t)
	lid := types.NewJID("5550001", types.HiddenUserServer)
	r.phoneOf = func(j types.JID) types.JID {
		if j.User == lid.User {
			return sari
		}
		return types.EmptyJID
	}
	r.come(sari, sari, "F1", false, text("dari nomor"))
	r.come(lid, lid, "F2", false, text("dari LID"))
	if c := r.chats(); len(c) != 1 || c[0].Unread != 2 {
		t.Fatalf("satu orang harus satu obrolan %+v", c)
	}
	if err := r.call("send", map[string]any{"chat": sari.String(), "text": "oke"}, nil); err != nil {
		t.Fatal(err)
	}
	list := r.msgs(sari)
	id := list[len(list)-1].ID
	mark := func(ids string, kind types.ReceiptType, own bool) {
		r.receipt(&events.Receipt{MessageIDs: []string{ids}, Timestamp: r.now(), Type: kind, MessageSource: types.MessageSource{Chat: lid, Sender: lid, IsFromMe: own}})
	}
	mark(id, types.ReceiptTypeRead, false)
	mark(id, types.ReceiptTypeDelivered, false)
	if m := r.msgs(sari)[2]; m.State != 3 {
		t.Fatal(m.State)
	}
	// Tanda terima yang datang lebih dulu daripada catatannya tetap terpakai.
	mark("OUT99", types.ReceiptTypeDelivered, false)
	r.recordSent(sari, "OUT99", text("menyusul"))
	if m := r.msgs(sari)[3]; m.State != 2 {
		t.Fatal(m.State)
	}
	r.come(sari, sari, "F3", false, text("baru"))
	mark("F3", types.ReceiptTypeReadSelf, true)
	if c := r.chats(); c[0].Unread != 0 {
		t.Fatal("dibaca di HP lain")
	}
	r.come(sari, sari, "F4", false, &waE2E.Message{ExtendedTextMessage: &waE2E.ExtendedTextMessage{Text: proto.String("sebentar"), ContextInfo: &waE2E.ContextInfo{Expiration: proto.Uint32(3600)}}})
	r.wa.sent = nil
	_ = r.call("send", map[string]any{"chat": sari.String(), "text": "siap"}, nil)
	if r.wa.sent[0].GetExtendedTextMessage().GetContextInfo().GetExpiration() != 3600 {
		t.Fatal("balasan harus ikut hilang")
	}
	r.view.mu.Lock()
	r.view.tidy(r.now().Add(2 * time.Hour))
	r.view.mu.Unlock()
	for _, m := range r.msgs(sari) {
		if m.Text == "sebentar" {
			t.Fatal("pesan sementara belum hilang")
		}
	}
}

// Menanyakan perubahan saja tidak boleh membuat folder apa pun.
func TestVersiChatTidakMembuatFolder(t *testing.T) {
	dir := filepath.Join(t.TempDir(), "engine")
	if ChatVersion(dir) != 0 {
		t.Fatal("belum ada isinya")
	}
	if _, err := os.Stat(dir); !os.IsNotExist(err) {
		t.Fatal("foldernya ikut terbuat")
	}
	out, err := Chat(dir, "list", "{}")
	if err != nil || !strings.Contains(out, `"chats":[]`) || ChatVersion(dir) == 0 {
		t.Fatal(out, err)
	}
	if _, err := Chat(dir, "send", `{"chat":"628222@s.whatsapp.net","text":"halo"}`); err == nil || !strings.Contains(err.Error(), "Belum tersambung") {
		t.Fatal(err)
	}
	inboxMu.Lock()
	inboxes[dir].db.Close()
	delete(inboxes, dir)
	inboxMu.Unlock()
}

// Di grup yang memakai LID, pesan dari aplikasi harus tercatat dan dikutip dengan LID juga.
func TestGrupLID(t *testing.T) {
	r := newChatRig(t)
	r.come(group, types.NewJID("5550001", types.HiddenUserServer), "G1", false, text("halo semua"))
	r.wa.sent = nil
	if err := r.call("send", map[string]any{"chat": group.String(), "text": "halo juga"}, nil); err != nil {
		t.Fatal(err)
	}
	own := r.msgs(group)[1].ID
	if err := r.call("send", map[string]any{"chat": group.String(), "text": "maksudku ini", "quote": own}, nil); err != nil {
		t.Fatal(err)
	}
	if got := contextOf(r.wa.sent[1]).GetParticipant(); got != myLID.String() {
		t.Fatal(got)
	}
	if m := r.msgs(group)[1]; m.Sender != myLID.String() || m.Who != "Anda" {
		t.Fatalf("%+v", m)
	}
}

func TestRiwayatDanBatasSimpanan(t *testing.T) {
	r := newChatRig(t)
	parse := func(j types.JID, w *webMessage) (*events.Message, error) {
		return &events.Message{Message: w.GetMessage(), Info: types.MessageInfo{ID: w.GetKey().GetID(), Timestamp: time.Unix(int64(w.GetMessageTimestamp()), 0), MessageSource: types.MessageSource{Chat: j, Sender: j}}}, nil
	}
	web := func(id string, at time.Time) *waHistorySync.HistorySyncMsg {
		return &waHistorySync.HistorySyncMsg{Message: &waWeb.WebMessageInfo{Key: &waCommon.MessageKey{ID: &id}, MessageTimestamp: proto.Uint64(uint64(at.Unix())), Message: text("lama " + id)}}
	}
	conv := &waHistorySync.Conversation{ID: proto.String(sari.String()), UnreadCount: proto.Uint32(3), Pinned: proto.Uint32(1)}
	for i := range 100 {
		conv.Messages = append(conv.Messages, web(string(rune('a'+i/26))+string(rune('a'+i%26)), r.now().Add(-time.Duration(i)*time.Minute)))
	}
	r.chatEvent(&events.HistorySync{Data: &waHistorySync.HistorySync{SyncType: waHistorySync.HistorySync_RECENT.Enum(), Conversations: []*waHistorySync.Conversation{conv}}}, parse)
	c := r.chats()
	if len(c) != 1 || c[0].Unread != 3 || !c[0].Pinned || len(r.wa.sent) != 0 {
		t.Fatalf("%+v", c)
	}
	list := r.msgs(sari)
	if len(list) != 50 || list[49].Text != "lama aa" {
		t.Fatal(len(list))
	}
	if err := r.call("older", map[string]any{"chat": sari.String()}, nil); err != nil || r.older == nil || r.older.ID != "dv" {
		t.Fatal(err, r.older)
	}
	old := &waHistorySync.Conversation{ID: proto.String(sari.String()), Messages: []*waHistorySync.HistorySyncMsg{web("zz", r.now().Add(-5*time.Hour))}}
	r.chatEvent(&events.HistorySync{Data: &waHistorySync.HistorySync{SyncType: waHistorySync.HistorySync_ON_DEMAND.Enum(), Conversations: []*waHistorySync.Conversation{old}}}, parse)
	var out struct {
		Msgs []msgRow
		More bool
	}
	_ = r.call("messages", map[string]any{"chat": sari.String(), "limit": 500}, &out)
	if len(out.Msgs) != 101 || out.Msgs[0].ID != "zz" || out.More || r.chats()[0].Unread != 3 {
		t.Fatal(len(out.Msgs), out.More)
	}
	// Obrolan yang tidak berubah tidak dikirim ulang ke halaman.
	var same struct {
		Same    bool
		Version int64
	}
	_ = r.call("messages", map[string]any{"chat": sari.String()}, &same)
	_ = r.call("messages", map[string]any{"chat": sari.String(), "version": same.Version}, &same)
	if !same.Same {
		t.Fatal(same)
	}
	for i := range inboxPerChat + 300 {
		r.record(&events.Message{Message: text("banyak"), Info: types.MessageInfo{ID: "N" + time.Duration(i).String(), Timestamp: r.now(), MessageSource: types.MessageSource{Chat: group, Sender: sari, IsGroup: true}}}, true)
	}
	var n int
	_ = r.view.db.QueryRow(`SELECT COUNT(*) FROM msgs WHERE chat=?`, group.String()).Scan(&n)
	if n > inboxPerChat+300 || n < inboxPerChat {
		t.Fatal(n)
	}
	r.view.wipe()
	if len(r.chats()) != 0 || len(r.msgs(sari)) != 0 {
		t.Fatal("belum kosong")
	}
}

// Gelombang pesan suara ikut tersimpan.
func TestGelombangSuara(t *testing.T) {
	r := newChatRig(t)
	r.come(sari, sari, "V1", false, &waE2E.Message{AudioMessage: &waE2E.AudioMessage{PTT: proto.Bool(true), Seconds: proto.Uint32(3), Waveform: []byte{0, 40, 99, 12}}})
	if m := r.msgs(sari); len(m) != 1 || m[0].Wave != "AChjDA==" {
		t.Fatalf("gelombang tidak tersimpan, %+v", m)
	}
}

func TestJenisPesan(t *testing.T) {
	for _, c := range []struct {
		m    *waE2E.Message
		kind string
		text string
	}{
		{&waE2E.Message{LocationMessage: &waE2E.LocationMessage{DegreesLatitude: proto.Float64(-7.7), DegreesLongitude: proto.Float64(110.4), Name: proto.String("UNY")}}, "lokasi", "-7.7"},
		{&waE2E.Message{ContactMessage: &waE2E.ContactMessage{DisplayName: proto.String("Budi"), Vcard: proto.String("BEGIN:VCARD\nTEL;type=CELL;waid=62812:+62 812-3456\nEND:VCARD")}}, "kontak", "Budi\n+62 812-3456"},
		{&waE2E.Message{PollCreationMessageV3: &waE2E.PollCreationMessage{Name: proto.String("Kapan"), Options: []*waE2E.PollCreationMessage_Option{{OptionName: proto.String("Senin")}}}}, "polling", "Kapan\n• Senin"},
		{&waE2E.Message{DocumentWithCaptionMessage: &waE2E.FutureProofMessage{Message: &waE2E.Message{DocumentMessage: &waE2E.DocumentMessage{FileName: proto.String("a.pdf"), Caption: proto.String("cek")}}}}, "berkas", "cek"},
		{&waE2E.Message{AudioMessage: &waE2E.AudioMessage{PTT: proto.Bool(true)}}, "suara", ""},
		{&waE2E.Message{VideoMessage: &waE2E.VideoMessage{GifPlayback: proto.Bool(true)}}, "gif", ""},
		{&waE2E.Message{ViewOnceMessageV2: &waE2E.FutureProofMessage{Message: &waE2E.Message{ImageMessage: &waE2E.ImageMessage{Caption: proto.String("rahasia")}}}}, "sekali", ""},
		{&waE2E.Message{SenderKeyDistributionMessage: &waE2E.SenderKeyDistributionMessage{}}, "", ""},
		{&waE2E.Message{PollUpdateMessage: &waE2E.PollUpdateMessage{}}, "", ""},
	} {
		if e := describe(c.m, false); e.kind != c.kind || !strings.Contains(e.text, c.text) || c.text == "" && e.text != "" {
			t.Errorf("%v menjadi %q %q", c.m, e.kind, e.text)
		}
	}
	for in, want := range map[string]string{"a.docx": "docx", "../../x": "bin", "a.sh;rm": "bin", "": "bin", "A.PDF": "pdf"} {
		if got := extFor("application/x-lain", in); got != want {
			t.Errorf("%q menjadi %q", in, got)
		}
	}
}

// Semua grup ikut tampil, dan pesan lama dari chat yang isinya masih sedikit diminta sendiri.
func TestGrupDanPesanLama(t *testing.T) {
	r := newChatRig(t)
	fillGap, fillWait = time.Millisecond, time.Millisecond
	lama := types.NewJID("12099", types.GroupServer)
	db, err := sql.Open("sqlite3", "file:"+filepath.Join(r.dir, "wa.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	if _, err := db.Exec(`CREATE TABLE whatsmeow_message_secrets(our_jid TEXT, chat_jid TEXT, sender_jid TEXT, message_id TEXT, key bytea NOT NULL, PRIMARY KEY(our_jid,chat_jid,sender_jid,message_id))`); err != nil {
		t.Fatal(err)
	}
	for _, s := range [][3]string{{group.String(), sari.String(), "K1"}, {group.String(), me.String(), "K2"}, {group.String(), me.String(), "K3"}, {sari.String(), sari.String(), "S1"}} {
		if _, err := db.Exec(`INSERT INTO whatsmeow_message_secrets VALUES('a',?,?,?,x'00')`, s[0], s[1], s[2]); err != nil {
			t.Fatal(err)
		}
	}
	var asked []string
	r.line.known = func(j types.JID) []anchor { return sessionAnchors(r.dir, j, me, myLID) }
	r.line.groups = func() ([]*types.GroupInfo, error) {
		return []*types.GroupInfo{{JID: group, GroupName: types.GroupName{Name: "Kelas E1"}}, {JID: lama, GroupName: types.GroupName{Name: "Alumni"}}}, nil
	}
	r.line.older = func(i *types.MessageInfo, _ int) error {
		asked = append(asked, i.Chat.User+" "+i.ID+map[bool]string{true: " aku", false: ""}[i.IsFromMe])
		r.answered.Add(1)
		return nil
	}
	r.come(sari, sari, "S1", false, text("halo"))
	r.prime()
	var names []string
	for _, c := range r.chats() {
		names = append(names, c.Name)
	}
	if got := strings.Join(names, ", "); got != "Sari Dewi, Alumni, Kelas E1" {
		t.Fatal(got)
	}
	if got := strings.Join(asked, ", "); got != "628222 S1" {
		t.Fatal(got)
	}
	r.groupsAt = time.Time{}
	if r.prime(); len(asked) != 1 {
		t.Fatal("permintaan awalnya cukup sekali", asked)
	}
	// Chat yang masih kosong memakai pesan yang dikenal sesi WhatsApp.
	if err := r.call("older", map[string]any{"chat": group.String()}, nil); err != nil || strings.Join(asked[1:], ", ") != "12036 K3 aku, 12036 K1" {
		t.Fatal(err, asked)
	}
	if err := r.call("older", map[string]any{"chat": lama.String()}, nil); err == nil || !strings.Contains(err.Error(), "Belum ada pesan yang dikenal") {
		t.Fatal(err)
	}
	// Chat yang dihapus di WhatsApp tidak muncul lagi sampai ada pesan baru.
	has := func(name string) bool {
		for _, c := range r.chats() {
			if c.Name == name {
				return true
			}
		}
		return false
	}
	r.chatEvent(&events.DeleteChat{JID: lama}, nil)
	r.learnGroups()
	if has("Alumni") {
		t.Fatal("chat yang dihapus masih tampil")
	}
	if r.come(lama, sari, "L1", false, text("reuni yuk")); !has("Alumni") {
		t.Fatal("pesan baru harus memunculkannya lagi")
	}
}

// Yang ditulis di aplikasi harus sampai ke WhatsApp tanpa diubah, termasuk yang mirip perintah.
func TestTulisanTidakDiubah(t *testing.T) {
	r := newChatRig(t)
	for i, s := range []string{"!stiker", "MhyAi halo", "a : b"} {
		if err := r.call("send", map[string]any{"chat": sari.String(), "text": s}, nil); err != nil {
			t.Fatal(err)
		}
		if len(r.wa.sent) != i+1 || textOf(r.wa.sent[i]) != s {
			t.Fatal(r.wa.sent)
		}
	}
}

// Kalau HP utama diam, permintaannya berhenti dan dicoba lagi lain kali.
func TestHPUtamaTidakMenjawab(t *testing.T) {
	r := newChatRig(t)
	fillGap, fillWait = time.Millisecond, time.Millisecond
	asked := 0
	r.line.older = func(*types.MessageInfo, int) error { asked++; return nil }
	for i := range 9 {
		j := types.NewJID("62877"+string(rune('0'+i)), types.DefaultUserServer)
		r.come(j, j, "P"+string(rune('0'+i)), false, text("halo"))
	}
	for range 5 {
		r.fill()
	}
	if asked != 3*fillTries || r.view.meta("filled") != "xxx" {
		t.Fatal(asked, r.view.meta("filled"))
	}
}
