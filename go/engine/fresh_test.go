package engine

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/base64"
	"encoding/binary"
	"errors"
	"os"
	"path/filepath"
	"testing"

	"go.mau.fi/whatsmeow"
	"go.mau.fi/whatsmeow/proto/waE2E"
	"go.mau.fi/whatsmeow/proto/waHistorySync"
	"go.mau.fi/whatsmeow/proto/waSyncAction"
	"go.mau.fi/whatsmeow/types"
	"go.mau.fi/whatsmeow/types/events"
	"google.golang.org/protobuf/proto"
)

func webp(moving bool, exif string) []byte {
	chunk := func(name string, body []byte) []byte {
		out := append([]byte(name), binary.LittleEndian.AppendUint32(nil, uint32(len(body)))...)
		if out = append(out, body...); len(body)%2 == 1 {
			out = append(out, 0)
		}
		return out
	}
	flag := byte(0)
	if moving {
		flag = 2
	}
	body := append([]byte("WEBP"), chunk("VP8X", []byte{flag, 0, 0, 0, 0, 0, 0, 0, 0, 0})...)
	if exif != "" {
		body = append(body, chunk("EXIF", []byte("II*\x00"+exif))...)
	}
	return append(append([]byte("RIFF"), binary.LittleEndian.AppendUint32(nil, uint32(len(body)))...), body...)
}

func TestStatusTulisan(t *testing.T) {
	r := newChatRig(t)
	if err := r.call("postStatus", map[string]any{"text": "  Libur telah tiba ", "bg": 0x7A3E9D}, nil); err != nil {
		t.Fatal(err)
	}
	m := r.wa.sent[0].GetExtendedTextMessage()
	if m.GetText() != "Libur telah tiba" || m.GetBackgroundArgb() != 0xFF7A3E9D {
		t.Fatal(m)
	}
	var out struct{ People []statusRow }
	_ = r.call("statuses", nil, &out)
	if len(out.People) != 1 || !out.People[0].Mine || out.People[0].Status[0].Text != "Libur telah tiba" || uint32(out.People[0].Status[0].Bg) != 0xFF7A3E9D {
		t.Fatalf("%+v", out)
	}
	if r.call("postStatus", map[string]any{"text": " "}, nil) == nil || r.call("postStatus", map[string]any{"text": string(bytes.Repeat([]byte("a"), 701))}, nil) == nil {
		t.Fatal("yang kosong dan yang terlalu panjang harusnya ditolak")
	}
}

func TestCekNomor(t *testing.T) {
	for in, want := range map[string]string{"0812-3456-7890": "6281234567890", "+62 812 3456 7890": "6281234567890", "6281234567890": "6281234567890", "Budi": "", "0812": "", "08123x456789": ""} {
		if got := phoneDigits(in); got != want {
			t.Error(in, got)
		}
	}
	r := newChatRig(t)
	var asked []string
	r.line.lookup = func(_ context.Context, d string) (types.JID, bool, error) {
		asked = append(asked, d)
		return types.NewJID(d, types.DefaultUserServer), d == "628222", errors.New("")
	}
	if r.call("lookup", map[string]any{"text": "08222333"}, nil) == nil {
		t.Fatal("galat harus disampaikan")
	}
	r.line.lookup = func(_ context.Context, d string) (types.JID, bool, error) {
		return types.NewJID("628222", types.DefaultUserServer), d == "628222333", nil
	}
	var c chatRow
	if err := r.call("lookup", map[string]any{"text": "08222333"}, &c); err != nil || c.ID != sari.String() || c.Name != "Sari Dewi" {
		t.Fatal(err, c)
	}
	if r.call("lookup", map[string]any{"text": "0899999999"}, nil) == nil {
		t.Fatal("yang tidak memakai WhatsApp harusnya ditolak")
	}
}

func TestBuatGrup(t *testing.T) {
	r := newChatRig(t)
	var req whatsmeow.ReqCreateGroup
	r.line.create = func(q whatsmeow.ReqCreateGroup) (*types.GroupInfo, error) {
		req = q
		g := &types.GroupInfo{JID: types.NewJID("12099", types.GroupServer), GroupName: types.GroupName{Name: q.Name}}
		g.IsParent = q.IsParent
		return g, nil
	}
	var c chatRow
	if err := r.call("createGroup", map[string]any{"name": "  Tim  Robot ", "members": []string{sari.String(), me.String(), group.String(), "x"}}, &c); err != nil {
		t.Fatal(err)
	}
	if req.Name != "Tim Robot" || len(req.Participants) != 1 || req.Participants[0] != sari || req.IsParent || c.ID != "12099@g.us" {
		t.Fatalf("%+v %+v", req, c)
	}
	if list := r.chats(); len(list) != 1 || list[0].Name != "Tim Robot" || !list[0].Group {
		t.Fatalf("%+v", list)
	}
	if r.call("createGroup", map[string]any{"name": "Kosong"}, nil) == nil || r.call("createGroup", map[string]any{"members": []string{sari.String()}}, nil) == nil {
		t.Fatal("tanpa nama atau tanpa anggota harusnya ditolak")
	}
	if err := r.call("createGroup", map[string]any{"name": "KOMUNITAS", "parent": true}, &c); err != nil || !req.IsParent || len(req.Participants) != 0 {
		t.Fatal(err, req)
	}
}

func TestSeringDihubungi(t *testing.T) {
	r := newChatRig(t)
	r.come(group, me, "A1", true, text("satu"))
	r.come(group, me, "A2", true, text("dua"))
	r.come(sari, me, "B1", true, text("tiga"))
	r.come(sari, sari, "B2", false, text("empat"))
	r.learnGroups()
	var out struct {
		People []chatRow
		Often  []string
		Me     string
	}
	if err := r.call("contacts", nil, &out); err != nil || len(out.Often) != 2 || out.Often[0] != group.String() || out.Often[1] != sari.String() || out.Me != me.String() {
		t.Fatalf("%v %+v", err, out)
	}
}

func TestStiker(t *testing.T) {
	r := newChatRig(t)
	type rows struct{ Recent, Fav, Chat, Gif []stickerRow }
	get := func() (o rows) {
		t.Helper()
		if err := r.call("stickers", nil, &o); err != nil {
			t.Fatal(err)
		}
		return o
	}
	make := func(name string, moving bool) ([]byte, []byte) {
		data := webp(moving, `{"sticker-pack-name":"Paket `+name+`","emojis":["😀"]}`)
		r.wa.files["/"+name] = data
		hash := sha256.Sum256(data)
		return data, hash[:]
	}
	// Favorit dan yang terakhir dipakai datang dari HP utama, diunduh saat terlihat saja.
	_, hash := make("kucing", true)
	fav := func(on bool, at int64) {
		r.chatEvent(&events.AppState{Index: []string{"favoriteSticker", base64.StdEncoding.EncodeToString(hash)}, SyncActionValue: &waSyncAction.SyncActionValue{Timestamp: proto.Int64(at * 1000),
			StickerAction: &waSyncAction.StickerAction{DirectPath: proto.String("/kucing"), IsFavorite: proto.Bool(on), Audio: &waSyncAction.StickerAudio{DirectPath: proto.String("/meong"), Mimetype: proto.String("audio/ogg"), FileSHA256: []byte{1, 2}}}}}, nil)
	}
	fav(true, 1000)
	_, old := make("bebek", false)
	r.chatEvent(&events.HistorySync{Data: &waHistorySync.HistorySync{SyncType: waHistorySync.HistorySync_RECENT.Enum(), RecentStickers: []*waHistorySync.StickerMetadata{
		{DirectPath: proto.String("/bebek"), FileSHA256: old, LastStickerSentTS: proto.Int64(r.now().UnixMilli() - 90000)}}}}, nil)
	o := get()
	if len(o.Fav) != 1 || !o.Fav[0].Sound || o.Fav[0].File != "" || len(o.Recent) != 1 || o.Recent[0].Fav || r.fetched != 0 {
		t.Fatalf("%+v %d", o, r.fetched)
	}
	var f struct{ File string }
	for range 2 {
		if err := r.call("stickerFile", map[string]any{"id": o.Fav[0].Sum}, &f); err != nil || f.File == "" || r.fetched != 1 {
			t.Fatal(err, f, r.fetched)
		}
	}
	if o = get(); o.Fav[0].File != f.File || o.Fav[0].Find != "Paket kucing  😀" {
		t.Fatalf("%+v", o.Fav)
	}
	r.wa.files["/meong"] = []byte("OggS")
	if err := r.call("stickerSound", map[string]any{"id": o.Fav[0].Sum}, &f); err != nil || f.File == "" {
		t.Fatal(err)
	}

	// Mengirimnya mengunggah ulang berkasnya, dan yang bersuara tetap dibungkus.
	if err := r.call("sendSticker", map[string]any{"chat": sari.String(), "id": o.Fav[0].Sum}, nil); err != nil {
		t.Fatal(err)
	}
	m := r.wa.sent[0].GetAudioStickerMessage().GetMessage().GetStickerMessage()
	if m.GetDirectPath() != "/d" || !m.GetIsAnimated() || m.GetAudioMessage().GetDirectPath() != "/d" || m.GetStickerSentTS() == 0 {
		t.Fatal(r.wa.sent[0])
	}
	if list := r.msgs(sari); len(list) != 1 || list[0].Kind != "stiker" || list[0].Secs != 1 || list[0].File == "" {
		t.Fatalf("%+v", list)
	}
	if o = get(); len(o.Recent) != 2 || o.Recent[0].Sum != o.Fav[0].Sum {
		t.Fatalf("%+v", o.Recent)
	}

	// Stiker dari chat bisa dijadikan favorit lalu dikirim lagi.
	_, duck := make("dari chat", false)
	r.come(group, sari, "S1", false, &waE2E.Message{StickerMessage: &waE2E.StickerMessage{DirectPath: proto.String("/dari chat"), FileSHA256: duck, Mimetype: proto.String("image/webp")}})
	_ = r.call("download", map[string]any{"chat": group.String(), "id": "S1"}, nil)
	o = get()
	from := map[string]any{"chat": sari.String(), "id": o.Chat[0].Sum, "from": o.Chat[0].Chat, "of": o.Chat[0].ID, "on": true}
	if o.Chat[0].ID != "S1" || r.call("favSticker", from, nil) != nil {
		t.Fatalf("%+v", o.Chat)
	}
	if o = get(); len(o.Fav) != 2 || o.Fav[0].File == "" || !o.Chat[0].Fav {
		t.Fatalf("%+v", o.Fav)
	}
	r.call("clearMedia", nil, nil)
	if o = get(); o.Fav[0].File == "" {
		t.Fatal("menghapus unduhan jangan ikut menghapus koleksi stiker")
	}
	if err := r.call("sendSticker", from, nil); err != nil || r.wa.sent[1].GetStickerMessage() == nil {
		t.Fatal(err)
	}
	fav(false, 2000)
	_ = r.call("dropSticker", map[string]any{"id": o.Recent[0].Sum}, nil)
	if o = get(); len(o.Fav) != 1 || len(o.Recent) != 2 {
		t.Fatalf("%+v", o)
	}

	// Stiker buatan sendiri.
	put := func(name string, data []byte) {
		_ = os.MkdirAll(filepath.Join(r.dir, "kirim"), 0o700)
		_ = os.WriteFile(filepath.Join(r.dir, "kirim", name), data, 0o600)
	}
	put("a", webp(false, ""))
	var s stickerRow
	if err := r.call("makeSticker", map[string]any{"file": "a"}, &s); err != nil || s.Sum == "" {
		t.Fatal(err)
	}
	if err := r.call("sendSticker", map[string]any{"chat": sari.String(), "id": s.Sum}, nil); err != nil || r.wa.sent[2].GetStickerMessage().GetIsAnimated() {
		t.Fatal(err)
	}
	put("b", jpg(4, 4))
	if r.call("makeSticker", map[string]any{"file": "b"}, nil) == nil {
		t.Fatal("yang bukan WebP harusnya ditolak")
	}
}
