package engine

import (
	"context"
	"errors"
	"strings"
	"testing"
	"time"

	"go.mau.fi/whatsmeow"
	"go.mau.fi/whatsmeow/proto/waCommon"
	"go.mau.fi/whatsmeow/proto/waE2E"
	"go.mau.fi/whatsmeow/proto/waWeb"
	"go.mau.fi/whatsmeow/types"
	"go.mau.fi/whatsmeow/types/events"
	"google.golang.org/protobuf/proto"
)

func lastOf(t *testing.T, r *chatRig, chat types.JID) msgRow {
	t.Helper()
	m := r.msgs(chat)
	if len(m) == 0 {
		t.Fatal("tidak ada pesan")
	}
	return m[len(m)-1]
}

func TestKirimLokasiDanKontak(t *testing.T) {
	r := newChatRig(t)
	r.come(sari, sari, "A1", false, text("di mana?"))
	if err := r.call("sendPlace", map[string]any{"chat": sari.String(), "lat": -7.7713, "lon": 110.3775, "name": " Kampus  UNY ", "text": "Karangmalang", "quote": "A1"}, nil); err != nil {
		t.Fatal(err)
	}
	v := r.wa.sent[0].GetLocationMessage()
	if v.GetDegreesLatitude() != -7.7713 || v.GetName() != "Kampus UNY" || v.GetAddress() != "Karangmalang" || v.GetContextInfo().GetStanzaID() != "A1" {
		t.Fatal(v)
	}
	if m := lastOf(t, r, sari); m.Kind != "lokasi" || m.Name != "Kampus UNY\nKarangmalang" || !strings.Contains(m.Text, "-7.7713") || m.Quote != "A1" {
		t.Fatalf("%+v", m)
	}
	for _, a := range []map[string]any{{"lat": 91, "lon": 1}, {"lat": 0, "lon": 0}} {
		a["chat"] = sari.String()
		if r.call("sendPlace", a, nil) == nil {
			t.Fatal("harusnya ditolak", a)
		}
	}

	if err := r.call("sendContacts", map[string]any{"chat": sari.String(), "members": []string{sari.String()}}, nil); err != nil {
		t.Fatal(err)
	}
	c := r.wa.sent[1].GetContactMessage()
	if c.GetDisplayName() != "Sari Dewi" || !strings.Contains(c.GetVcard(), "waid=628222:+628222") || !strings.Contains(c.GetVcard(), "FN:Sari Dewi\n") {
		t.Fatal(c)
	}
	if m := lastOf(t, r, sari); m.Kind != "kontak" || m.Text != "Sari Dewi\n+628222" {
		t.Fatalf("%+v", m)
	}
	if err := r.call("sendContacts", map[string]any{"chat": sari.String(), "members": []string{sari.String(), me.String(), group.String()}, "name": "Contoh; A"}, nil); err != nil {
		t.Fatal(err)
	}
	if l := r.wa.sent[2].GetContactsArrayMessage(); len(l.GetContacts()) != 2 || l.GetDisplayName() != "2 kontak" || !strings.Contains(l.Contacts[1].GetVcard(), `FN:Contoh\; A`) {
		t.Fatal(l)
	}
	if r.call("sendContacts", map[string]any{"chat": sari.String(), "members": []string{group.String()}}, nil) == nil {
		t.Fatal("grup bukan kontak")
	}
}

func TestPolling(t *testing.T) {
	r := newChatRig(t)
	r.come(group, sari, "A1", false, text("halo"))
	bad := [][]string{{"satu"}, {"Ya", "ya "}, strings.Split(strings.Repeat("a,b,c,d,e,f,g,", 2), ",")}
	for _, o := range bad {
		if r.call("sendPoll", map[string]any{"chat": group.String(), "text": "Kapan?", "options": o}, nil) == nil {
			t.Fatal("harusnya ditolak", o)
		}
	}
	var sent sentRow
	if err := r.call("sendPoll", map[string]any{"chat": group.String(), "text": " Kumpul  kapan? ", "options": []string{"Sabtu", " Minggu ", ""}}, &sent); err != nil {
		t.Fatal(err)
	}
	m := r.wa.sent[0]
	if p := m.GetPollCreationMessage(); p.GetName() != "Kumpul kapan?" || len(p.GetOptions()) != 2 || p.GetSelectableOptionsCount() != 1 || len(m.GetMessageContextInfo().GetMessageSecret()) != 32 {
		t.Fatal(m)
	}

	// Suara orang lain datang tersandi, lalu diubah, lalu ditarik.
	picked := []string{"Minggu"}
	r.line.vote = func(v *events.Message) (*waE2E.PollVoteMessage, error) {
		return &waE2E.PollVoteMessage{SelectedOptions: whatsmeow.HashPollOptions(picked)}, nil
	}
	suara := func(at int64) {
		r.come(group, sari, "V", false, &waE2E.Message{PollUpdateMessage: &waE2E.PollUpdateMessage{PollCreationMessageKey: &waCommon.MessageKey{ID: &sent.ID}, SenderTimestampMS: &at}})
	}
	suara(1000)
	p := lastOf(t, r, group).Poll
	if p == nil || p.Many || p.People != 1 || p.Options[1].N != 1 || p.Options[1].Who[0] != "Sari Dewi" || p.Options[0].N != 0 {
		t.Fatalf("%+v", p)
	}
	picked = []string{"Sabtu"}
	suara(500) // yang lebih lama tidak boleh menimpa
	if p = lastOf(t, r, group).Poll; p.Options[1].N != 1 {
		t.Fatalf("%+v", p)
	}

	// Suara sendiri.
	var asked *types.MessageInfo
	r.line.cast = func(_ context.Context, i *types.MessageInfo, o []string) (*waE2E.Message, error) {
		asked = i
		return &waE2E.Message{PollUpdateMessage: &waE2E.PollUpdateMessage{}}, nil
	}
	pilih := func(o ...string) error {
		return r.call("vote", map[string]any{"chat": group.String(), "id": sent.ID, "options": o}, nil)
	}
	if pilih("Sabtu", "Minggu") == nil || pilih("Senin") == nil {
		t.Fatal("pilihan ganda dan pilihan asing harusnya ditolak")
	}
	if err := pilih("Sabtu"); err != nil || !asked.IsFromMe || !asked.IsGroup || asked.ID != sent.ID {
		t.Fatal(err, asked)
	}
	if p = lastOf(t, r, group).Poll; p.People != 2 || !p.Options[0].Mine || p.Options[0].Who[0] != "Anda" {
		t.Fatalf("%+v", p)
	}
	time.Sleep(2 * time.Millisecond)
	if err := pilih(); err != nil {
		t.Fatal(err)
	}
	if p = lastOf(t, r, group).Poll; p.People != 1 || p.Options[0].N != 0 {
		t.Fatalf("suara ditarik %+v", p)
	}
	r.line.cast = func(context.Context, *types.MessageInfo, []string) (*waE2E.Message, error) {
		return nil, errors.Join(whatsmeow.ErrOriginalMessageSecretNotFound)
	}
	if err := pilih("Sabtu"); err == nil || !strings.Contains(err.Error(), "HP utama") {
		t.Fatal(err)
	}

	// Polling lama yang cuma punya tulisan tetap terbaca, dan suaranya ikut dari riwayat.
	r.view.exec(`INSERT INTO msgs(chat,id,sender,who,mine,at,kind,text) VALUES(?,?,?,?,0,?,'polling',?)`, group.String(), "LAMA", sari.String(), "Sari Dewi", time.Now().Unix()+5, "Makan apa?\n• Soto\n• Bakso")
	r.votesOf(group.String(), group, &waWeb.WebMessageInfo{Key: &waCommon.MessageKey{ID: proto.String("LAMA")}, PollUpdates: []*waWeb.PollUpdate{
		{PollUpdateMessageKey: &waCommon.MessageKey{Participant: proto.String(sari.String())}, Vote: &waE2E.PollVoteMessage{SelectedOptions: whatsmeow.HashPollOptions([]string{"Soto", "Bakso"})}, SenderTimestampMS: proto.Int64(9)},
		{PollUpdateMessageKey: &waCommon.MessageKey{FromMe: proto.Bool(true)}, Vote: &waE2E.PollVoteMessage{SelectedOptions: whatsmeow.HashPollOptions([]string{"Soto"})}, SenderTimestampMS: proto.Int64(9)}}})
	if p = lastOf(t, r, group).Poll; p == nil || !p.Many || p.People != 2 || p.Options[0].N != 2 || !p.Options[0].Mine || p.Options[1].N != 1 {
		t.Fatalf("%+v", p)
	}
}

func TestAcara(t *testing.T) {
	r := newChatRig(t)
	start := time.Now().Add(time.Hour).Unix()
	for _, a := range []map[string]any{{"name": "", "start": start}, {"name": "A"}, {"name": "A", "start": start - 7200}, {"name": "A", "start": start, "end": start}} {
		a["chat"] = group.String()
		if r.call("sendEvent", a, nil) == nil {
			t.Fatal("harusnya ditolak", a)
		}
	}
	r.come(group, sari, "A1", false, text("halo"))
	if err := r.call("sendEvent", map[string]any{"chat": group.String(), "name": "Uji alat", "text": "Bawa laptop", "place": "Bengkel", "start": start, "end": start + 3600}, nil); err != nil {
		t.Fatal(err)
	}
	m := r.wa.sent[0]
	if v := m.GetEventMessage(); v.GetName() != "Uji alat" || v.GetStartTime() != start || v.GetLocation().GetName() != "Bengkel" || len(m.GetMessageContextInfo().GetMessageSecret()) != 32 {
		t.Fatal(m)
	}
	if g := lastOf(t, r, group); g.Kind != "acara" || g.Text != "Uji alat" || g.Event == nil || g.Event.About != "Bawa laptop" || g.Event.Place != "Bengkel" || g.Event.Start != start || g.Event.End != start+3600 {
		t.Fatalf("%+v %+v", g, g.Event)
	}
	if c := r.chats(); !strings.Contains(c[0].Last, "Acara, Uji alat") {
		t.Fatal(c[0].Last)
	}

	// Acara orang lain yang kemudian dibatalkan.
	r.come(group, sari, "E1", false, &waE2E.Message{EventMessage: &waE2E.EventMessage{Name: proto.String("Futsal"), StartTime: proto.Int64(start * 1000)}})
	if g := lastOf(t, r, group); g.Event.Start != start || g.Event.Off {
		t.Fatalf("%+v", g.Event)
	}
	r.line.decrypt = func(*events.Message) (*waE2E.Message, error) {
		return &waE2E.Message{EventMessage: &waE2E.EventMessage{Name: proto.String("Futsal"), StartTime: proto.Int64(start), IsCanceled: proto.Bool(true)}}, nil
	}
	r.come(group, sari, "E2", false, &waE2E.Message{SecretEncryptedMessage: &waE2E.SecretEncryptedMessage{SecretEncType: waE2E.SecretEncryptedMessage_EVENT_EDIT.Enum(), TargetMessageKey: &waCommon.MessageKey{ID: proto.String("E1")}}})
	for _, g := range r.msgs(group) {
		if g.ID == "E1" && (!g.Event.Off || !g.Edited) {
			t.Fatalf("%+v", g)
		}
	}
}
