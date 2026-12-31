package engine

import (
	"encoding/binary"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"google.golang.org/protobuf/proto"

	"go.mau.fi/whatsmeow/proto/waE2E"
	"go.mau.fi/whatsmeow/proto/waHistorySync"
	"go.mau.fi/whatsmeow/proto/waSyncAction"
	"go.mau.fi/whatsmeow/types"
	"go.mau.fi/whatsmeow/types/events"
)

func TestKirimPesanSuara(t *testing.T) {
	r := newChatRig(t)
	dir := filepath.Join(r.dir, "kirim")
	_ = os.MkdirAll(dir, 0o700)
	pcm := make([]byte, voiceRate*2*3)
	for i := range len(pcm) / 2 {
		if i > voiceRate { // detik pertama sunyi
			binary.LittleEndian.PutUint16(pcm[i*2:], uint16(int16(8000-16000*(i%2))))
		}
	}
	_ = os.WriteFile(filepath.Join(dir, "r"), pcm, 0o600)
	if err := r.call("sendVoice", map[string]any{"chat": sari.String(), "file": "r"}, nil); err != nil {
		t.Fatal(err)
	}
	a := r.wa.sent[0].AudioMessage
	if !a.GetPTT() || a.GetSeconds() != 3 || a.GetMimetype() != "audio/ogg; codecs=opus" || len(a.Waveform) != 64 || a.Waveform[2] != 0 || a.Waveform[60] != 100 {
		t.Fatal(a)
	}
	if m := r.msgs(sari)[0]; m.Kind != "suara" || m.File == "" || !m.Mine {
		t.Fatalf("rekaman sendiri harus langsung bisa diputar %+v", m)
	}
	_ = os.WriteFile(filepath.Join(dir, "r"), pcm[:4000], 0o600)
	if err := r.call("sendVoice", map[string]any{"chat": sari.String(), "file": "r"}, nil); err == nil || len(r.wa.sent) != 1 {
		t.Fatal("rekaman sekejap harus ditolak")
	}
	if left, _ := os.ReadDir(dir); len(left) != 0 {
		t.Fatal(left)
	}
}

func TestTeruskanDanStiker(t *testing.T) {
	r := newChatRig(t)
	r.wa.files["/f"], r.wa.files["/s"] = []byte("isi foto"), []byte("isi stiker")
	r.come(sari, sari, "A1", false, &waE2E.Message{ImageMessage: &waE2E.ImageMessage{URL: proto.String("lama"), DirectPath: proto.String("/f"), Mimetype: proto.String("image/jpeg"), Caption: proto.String("lihat"), JPEGThumbnail: []byte("kecil")}})
	r.come(sari, sari, "A2", false, text("teks biasa"))
	forward := func(id string, plain bool) error {
		return r.call("forward", map[string]any{"chat": sari.String(), "id": id, "to": group.String(), "plain": plain}, nil)
	}
	if err := forward("A1", false); err != nil {
		t.Fatal(err)
	}
	if i := r.wa.sent[0].ImageMessage; i.GetURL() != "lama" || i.GetCaption() != "lihat" || string(i.JPEGThumbnail) != "kecil" || !i.GetContextInfo().GetIsForwarded() || r.fetched != 0 {
		t.Fatal(i)
	}
	if err := forward("A2", false); err != nil || textOf(r.wa.sent[1]) != "teks biasa" || !contextOf(r.wa.sent[1]).GetIsForwarded() {
		t.Fatal(err, r.wa.sent)
	}
	if m := r.msgs(group); len(m) != 2 || !m[0].Fwd || m[0].Kind != "foto" || !m[1].Fwd {
		t.Fatalf("%+v", m)
	}
	// Media lama diunduh lalu diunggah ulang, supaya masih bisa dibuka penerimanya.
	now := r.now
	r.now = func() time.Time { return now().Add(9 * 24 * time.Hour) }
	if err := forward("A1", false); err != nil || r.wa.sent[2].ImageMessage.GetURL() != "u" || r.fetched != 1 {
		t.Fatal(err, r.wa.sent[2])
	}
	r.now = now
	for _, id := range []string{"X", ""} {
		if forward(id, false) == nil {
			t.Error("harusnya ditolak", id)
		}
	}
	r.come(sari, sari, "O1", false, &waE2E.Message{ImageMessage: &waE2E.ImageMessage{ViewOnce: proto.Bool(true)}})
	if forward("O1", false) == nil {
		t.Fatal("sekali lihat tidak bisa diteruskan")
	}

	// Stiker yang sudah diunduh bisa dikirim lagi, yang kembar cukup satu.
	sticker := &waE2E.Message{StickerMessage: &waE2E.StickerMessage{DirectPath: proto.String("/s"), Mimetype: proto.String("image/webp"), FileSHA256: []byte("sama")}}
	var list struct{ Stickers []stickerRow }
	for _, id := range []string{"S1", "S2", "S3"} {
		r.come(sari, sari, id, false, sticker)
	}
	if _ = r.call("stickers", nil, &list); len(list.Stickers) != 0 {
		t.Fatal("yang belum diunduh tidak ikut", list)
	}
	for _, id := range []string{"S1", "S2"} {
		if err := r.call("download", map[string]any{"chat": sari.String(), "id": id}, nil); err != nil {
			t.Fatal(err)
		}
	}
	if _ = r.call("stickers", nil, &list); len(list.Stickers) != 1 {
		t.Fatal(list)
	}
	if err := forward(list.Stickers[0].ID, true); err != nil {
		t.Fatal(err)
	}
	if s := r.wa.sent[len(r.wa.sent)-1].StickerMessage; s == nil || s.GetContextInfo().GetIsForwarded() {
		t.Fatal(s)
	}
	if m := r.msgs(group); m[len(m)-1].File == "" {
		t.Fatal("stiker yang dikirim harus langsung tampil")
	}
}

func TestSebutanDanAnggota(t *testing.T) {
	r := newChatRig(t)
	budi := types.NewJID("6281100000000", types.DefaultUserServer)
	r.line.groups = func() ([]*types.GroupInfo, error) {
		return []*types.GroupInfo{{JID: group, GroupName: types.GroupName{Name: "Kelas E1"}, ParticipantCount: 3, Participants: []types.GroupParticipant{{JID: me}, {JID: budi}, {JID: myLID, PhoneNumber: sari}}},
			{JID: types.NewJID("777", types.GroupServer), GroupName: types.GroupName{Name: "Komunitas"}, GroupParent: types.GroupParent{IsParent: true}}}, nil
	}
	r.learnGroups()
	if c := r.chats(); len(c) != 1 || c[0].Name != "Kelas E1" {
		t.Fatalf("%+v", c)
	}
	var about struct {
		Members string
		Size    int
	}
	if err := r.call("about", map[string]any{"chat": group.String()}, &about); err != nil || about.Members != "Sari Dewi, +62 811-0000-0000, Anda" || about.Size != 3 {
		t.Fatal(err, about)
	}
	ci := &waE2E.ContextInfo{MentionedJID: []string{sari.String(), me.String()}, StanzaID: proto.String("Q"), Participant: proto.String(sari.String()),
		QuotedMessage: &waE2E.Message{ExtendedTextMessage: &waE2E.ExtendedTextMessage{Text: proto.String("cek @" + sari.User), ContextInfo: &waE2E.ContextInfo{MentionedJID: []string{sari.String()}}}}}
	r.come(group, budi, "A1", false, &waE2E.Message{ExtendedTextMessage: &waE2E.ExtendedTextMessage{Text: proto.String("@" + sari.User + " tolong ya"), ContextInfo: ci}})
	m := r.msgs(group)[0]
	if m.Text != "@Sari Dewi tolong ya" || strings.Join(m.Tags, ",") != "@Sari Dewi" || m.QuoteText != "cek @Sari Dewi" || m.Who != "~Budi" {
		t.Fatalf("%+v", m)
	}
	for in, want := range map[string]string{"6281234567890": "+62 812-3456-7890", "628222": "+628222", "14155550123": "+14155550123"} {
		if got := phoneText(in); got != want {
			t.Error(in, got)
		}
	}
}

func TestPanggilanDanBacaSemua(t *testing.T) {
	r := newChatRig(t)
	at := r.now().Add(-time.Hour)
	log := func(id string, in, video bool, res waSyncAction.CallLogRecord_CallResult) *waSyncAction.CallLogRecord {
		c := &waSyncAction.CallLogRecord{CallID: &id, IsIncoming: &in, IsVideo: &video, CallResult: &res, StartTime: proto.Int64(at.UnixMilli()), CallCreatorJID: proto.String(sari.String())}
		if !in {
			c.CallCreatorJID = proto.String(me.String())
			c.Participants = []*waSyncAction.CallLogRecord_ParticipantInfo{{UserJID: proto.String(me.String())}, {UserJID: proto.String(sari.String())}}
		}
		return c
	}
	r.chatEvent(&events.HistorySync{Data: &waHistorySync.HistorySync{SyncType: waHistorySync.HistorySync_RECENT.Enum(), CallLogRecords: []*waSyncAction.CallLogRecord{
		log("1", true, false, waSyncAction.CallLogRecord_MISSED), log("2", false, true, waSyncAction.CallLogRecord_CONNECTED), {}}}}, nil)
	r.chatEvent(&events.CallOffer{BasicCallMeta: types.BasicCallMeta{From: sari, CallCreator: sari, CallID: "3", Timestamp: r.now()}}, nil)
	var out struct{ Calls []callRow }
	if err := r.call("calls", nil, &out); err != nil || len(out.Calls) != 3 {
		t.Fatal(err, out)
	}
	if c := out.Calls[0]; c.Name != "Sari Dewi" || c.Mine || c.Text != "Telepon suara" {
		t.Fatalf("%+v", c)
	}
	if c := out.Calls[1]; !c.Mine || c.Text != "Telepon video" || c.Chat != sari.String() || c.At != at.Unix() || c.Note != "" {
		t.Fatalf("%+v", c)
	}
	if c := out.Calls[2]; c.Mine || c.Note != "Tak terjawab" {
		t.Fatalf("%+v", c)
	}

	r.come(group, sari, "A1", false, text("satu"))
	_ = Configure(`{"chatRead":true}`)
	defer Configure("")
	if err := r.call("readAll", nil, nil); err != nil {
		t.Fatal(err)
	}
	for _, c := range r.chats() {
		if c.Unread != 0 {
			t.Fatalf("%+v", c)
		}
	}
	if len(r.read) == 0 {
		t.Fatal("tanda dibacanya harus ikut terkirim")
	}
}

func TestKomunitasBintangFavorit(t *testing.T) {
	r := newChatRig(t)
	parent, news := types.NewJID("777", types.GroupServer), types.NewJID("778", types.GroupServer)
	link := types.GroupLinkedParent{LinkedParentJID: parent}
	r.line.groups = func() ([]*types.GroupInfo, error) {
		return []*types.GroupInfo{{JID: group, GroupName: types.GroupName{Name: "Kelas E1"}, GroupLinkedParent: link},
			{JID: news, GroupName: types.GroupName{Name: "Teknik"}, GroupLinkedParent: link, GroupIsDefaultSub: types.GroupIsDefaultSub{IsDefaultSubGroup: true}}}, nil
	}
	r.learnGroups()
	var list struct {
		Chats       []chatRow
		Communities map[string]string
	}
	_ = r.call("list", nil, &list)
	if len(list.Chats) != 2 || list.Communities[parent.String()] != "Teknik" || list.Chats[0].Parent != parent.String() || list.Chats[0].News || !list.Chats[1].News {
		t.Fatalf("%+v", list)
	}
	if !r.view.isCommunity(parent) || r.view.isCommunity(group) || r.view.isCommunity(sari) {
		t.Fatal("foto komunitas memakai permintaan sendiri")
	}

	// Bintang dari HP utama bisa datang sebelum pesannya.
	r.chatEvent(&events.Star{ChatJID: sari, MessageID: "A1", Action: &waSyncAction.StarAction{Starred: proto.Bool(true)}, FromFullSync: true}, nil)
	r.come(sari, sari, "A1", false, text("nomor rekening kas"))
	r.come(group, sari, "A2", false, text("jadwal"))
	var sent []string
	r.line.star = func(chat, sender types.JID, id string, mine, on bool) error {
		sent = append(sent, chat.User+" "+sender.User+" "+id)
		return nil
	}
	star := func(chat types.JID, id string, on bool) {
		if err := r.call("star", map[string]any{"chat": chat.String(), "id": id, "on": on}, nil); err != nil {
			t.Fatal(err)
		}
	}
	star(group, "A2", true)
	var out struct{ Starred []starRow }
	_ = r.call("starred", nil, &out)
	if len(out.Starred) != 2 || !r.msgs(sari)[0].Star || strings.Join(sent, ",") != "12036 628222 A2" {
		t.Fatal(out, sent)
	}
	for _, s := range out.Starred {
		if s.Name != "Kelas E1" && s.Name != "Sari Dewi" || s.Msg.Text == "" {
			t.Fatalf("%+v", s)
		}
	}
	star(sari, "A1", false)
	if _ = r.call("starred", nil, &out); len(out.Starred) != 1 || r.msgs(sari)[0].Star {
		t.Fatal(out)
	}

	favs := func() (names string) {
		for _, c := range r.chats() {
			if c.Fav {
				names += c.Name + ","
			}
		}
		return names
	}
	sync := func(ids ...string) {
		a := &waSyncAction.FavoritesAction{}
		for _, id := range ids {
			a.Favorites = append(a.Favorites, &waSyncAction.FavoritesAction_Favorite{ID: proto.String(id)})
		}
		r.chatEvent(&events.AppState{Index: []string{"favorites"}, SyncActionValue: &waSyncAction.SyncActionValue{FavoritesAction: a}}, nil)
	}
	sync(sari.String())
	if favs() != "Sari Dewi," {
		t.Fatal(favs())
	}
	_ = r.call("fav", map[string]any{"chat": group.String(), "on": true}, nil)
	if sync(); favs() != "Kelas E1," {
		t.Fatal(favs())
	}

	// Penghapusan lama yang ikut tersinkron tidak membuang riwayat yang baru datang.
	r.chatEvent(&events.DeleteChat{JID: sari, FromFullSync: true}, nil)
	r.chatEvent(&events.ClearChat{JID: sari, FromFullSync: true}, nil)
	if len(r.msgs(sari)) != 1 {
		t.Fatal("riwayatnya ikut terhapus")
	}
	r.chatEvent(&events.ClearChat{JID: sari}, nil)
	if len(r.msgs(sari)) != 0 {
		t.Fatal("pembersihan baru harus diikuti")
	}
}

func TestQRKontakDanCuplikan(t *testing.T) {
	r := newChatRig(t)
	r.line.contactQR = func() (string, error) { return "https://wa.me/qr/CONTOH", nil }
	var qr struct{ Image string }
	if err := r.call("myQr", nil, &qr); err != nil || !strings.HasPrefix(qr.Image, "data:image/png;base64,") {
		t.Fatal(err)
	}
	r.come(sari, sari, "A1", false, &waE2E.Message{ImageMessage: &waE2E.ImageMessage{Caption: proto.String("pantai")}})
	if c := r.chats()[0]; c.Kind != "foto" || c.Last != "pantai" {
		t.Fatalf("%+v", c)
	}
	r.come(sari, sari, "A2", false, &waE2E.Message{ImageMessage: &waE2E.ImageMessage{}})
	if c := r.chats()[0]; c.Last != "Foto" {
		t.Fatalf("%+v", c)
	}
}
