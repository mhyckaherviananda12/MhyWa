package engine

import (
	"errors"
	"fmt"
	"testing"
	"time"

	"go.mau.fi/whatsmeow/proto/waCommon"
	"go.mau.fi/whatsmeow/proto/waE2E"
	"go.mau.fi/whatsmeow/proto/waHistorySync"
	"go.mau.fi/whatsmeow/proto/waSyncAction"
	"go.mau.fi/whatsmeow/proto/waWeb"
	"go.mau.fi/whatsmeow/types"
	"go.mau.fi/whatsmeow/types/events"
	"google.golang.org/protobuf/proto"
)

func (r *chatRig) pinnedChats() (names string) {
	for _, c := range r.chats() {
		if c.Pinned {
			names += c.Name + ","
		}
	}
	return names
}

func (r *chatRig) pinnedIDs(chat types.JID) (ids string) {
	r.t.Helper()
	var out struct{ Pins []pinRow }
	if err := r.call("messages", map[string]any{"chat": chat.String()}, &out); err != nil {
		r.t.Fatal(err)
	}
	for _, p := range out.Pins {
		ids += p.ID + ","
	}
	return ids
}

func pinEvent(j types.JID, on bool) *events.Pin {
	return &events.Pin{JID: j, Action: &waSyncAction.PinAction{Pinned: proto.Bool(on)}}
}

func parseWeb(j types.JID, w *webMessage) (*events.Message, error) {
	return &events.Message{Message: w.GetMessage(), Info: types.MessageInfo{ID: w.GetKey().GetID(), Timestamp: time.Unix(int64(w.GetMessageTimestamp()), 0),
		MessageSource: types.MessageSource{Chat: j, Sender: sari, IsGroup: j.Server == types.GroupServer}}}, nil
}

// Riwayat dari HP utama biasanya tidak membawa tanda sematan. Sematan yang sudah tercatat tidak boleh hilang karenanya.
func TestSematanTidakTertimpaRiwayat(t *testing.T) {
	r := newChatRig(t)
	lid := types.NewJID("5550001", types.HiddenUserServer)
	r.phoneOf = func(j types.JID) types.JID {
		if j.User == lid.User {
			return sari
		}
		return types.EmptyJID
	}
	r.lidOf = func(j types.JID) types.JID {
		if j.User == sari.User {
			return lid
		}
		return types.EmptyJID
	}
	kept := map[types.JID]types.LocalChatSettings{lid: {Found: true, Pinned: true}, group: {Found: true, Archived: true}}
	r.line.settings = func(j types.JID) types.LocalChatSettings { return kept[j] }
	at := uint64(r.now().Add(-time.Hour).Unix())
	conv := func(j types.JID, id string) *waHistorySync.Conversation {
		return &waHistorySync.Conversation{ID: proto.String(j.String()), Messages: []*waHistorySync.HistorySyncMsg{{Message: &waWeb.WebMessageInfo{
			Key: &waCommon.MessageKey{ID: &id}, MessageTimestamp: &at, Message: text("lama")}}}}
	}
	r.chatEvent(&events.HistorySync{Data: &waHistorySync.HistorySync{SyncType: waHistorySync.HistorySync_RECENT.Enum(),
		Conversations: []*waHistorySync.Conversation{conv(sari, "H1"), conv(group, "H2")}}}, parseWeb)
	list := r.chats()
	if len(list) != 2 || r.pinnedChats() != "Sari Dewi," || list[0].Name != "Sari Dewi" || !list[1].Archived {
		t.Fatalf("%+v", list)
	}
	r.chatEvent(pinEvent(lid, false), nil)
	if r.pinnedChats() != "" {
		t.Fatal("dilepas di HP utama harus ikut lepas")
	}
}

func TestSematanChat(t *testing.T) {
	r := newChatRig(t)
	budi := types.NewJID("628333", types.DefaultUserServer)
	r.come(budi, budi, "A1", false, text("halo"))
	r.chatEvent(pinEvent(sari, true), nil) // sematannya datang sebelum ada pesan
	if list := r.chats(); len(list) != 2 || list[0].Name != "Sari Dewi" || !list[0].Pinned || list[1].Pinned {
		t.Fatalf("%+v", list)
	}
	r.chatEvent(pinEvent(types.NewJID("77", types.HiddenUserServer), true), nil)
	if len(r.chats()) != 2 {
		t.Fatal("orang yang belum dikenal jangan jadi baris tanpa nama")
	}

	var sent string
	r.line.pin = func(j types.JID, on bool) error { sent += fmt.Sprint(j.User, on, " "); return nil }
	for _, on := range []bool{true, false} {
		if err := r.call("pin", map[string]any{"chat": budi.String(), "on": on}, nil); err != nil {
			t.Fatal(err)
		}
		if got := r.pinnedChats(); (got == "Budi,Sari Dewi,") != on {
			t.Fatal(got)
		}
	}
	if sent != "628333true 628333false " {
		t.Fatal(sent)
	}
	r.line.pin = func(types.JID, bool) error { return errors.New("putus") }
	if r.call("pin", map[string]any{"chat": budi.String(), "on": true}, nil) == nil || r.pinnedChats() != "Sari Dewi," {
		t.Fatal("yang gagal dikirim jangan ditandai")
	}
}

// Yang sudah memakai versi lama tidak perlu menautkan ulang supaya sematannya muncul.
func TestSematanVersiLamaDisusulkan(t *testing.T) {
	r := newChatRig(t)
	r.come(sari, sari, "A1", false, text("halo"))
	r.come(group, sari, "A2", false, text("halo"))
	r.learnGroups()
	kept, asked, broken := map[types.JID]types.LocalChatSettings{}, 0, true
	r.line.saved = func() map[types.JID]types.LocalChatSettings { return kept }
	r.line.resync = func() error {
		if asked++; broken {
			return errors.New("kuncinya belum ada")
		}
		kept[group] = types.LocalChatSettings{Found: true, Pinned: true}
		return nil
	}
	if r.learnSettings(); r.pinnedChats() != "" || asked != 1 {
		t.Fatal("gagal")
	}
	broken = false
	if r.learnSettings(); r.pinnedChats() != "Kelas E1," || asked != 2 {
		t.Fatal(r.pinnedChats(), asked)
	}
	r.chatEvent(pinEvent(group, false), nil)
	if r.learnSettings(); r.pinnedChats() != "" || asked != 2 {
		t.Fatal("cukup sekali")
	}
}

func TestSematanPesan(t *testing.T) {
	r := newChatRig(t)
	pin := func(id, target string, own bool, kind waE2E.PinInChatMessage_Type, at time.Time, secs uint32) {
		r.come(group, sari, id, own, &waE2E.Message{MessageContextInfo: &waE2E.MessageContextInfo{MessageAddOnDurationInSecs: &secs},
			PinInChatMessage: &waE2E.PinInChatMessage{Key: &waCommon.MessageKey{ID: &target}, Type: kind.Enum(), SenderTimestampMS: proto.Int64(at.UnixMilli())}})
	}
	on, off, now := waE2E.PinInChatMessage_PIN_FOR_ALL, waE2E.PinInChatMessage_UNPIN_FOR_ALL, r.now()
	r.come(group, sari, "M1", false, text("kumpul jam 9"))
	r.come(group, sari, "M2", false, text("bawa laptop"))
	pin("P1", "M1", false, on, now.Add(-time.Minute), 86400)
	pin("P2", "M2", true, on, now, 604800)
	if got := r.pinnedIDs(group); got != "M2,M1," {
		t.Fatal(got)
	}
	list := r.msgs(group)
	if len(list) != 4 || list[2].Kind != "info" || list[2].Text != "Sari Dewi menyematkan pesan" || list[3].Text != "Anda menyematkan pesan" {
		t.Fatalf("%+v", list)
	}
	pin("P3", "M1", false, off, now.Add(-2*time.Minute), 0) // kabar lama yang datang belakangan
	if got := r.pinnedIDs(group); got != "M2,M1," {
		t.Fatal(got)
	}
	pin("P4", "M1", false, off, now.Add(-time.Second), 0)
	if got := r.pinnedIDs(group); got != "M2," {
		t.Fatal(got)
	}
	pin("P5", "M1", false, on, now.Add(-48*time.Hour), 86400) // waktunya sudah habis
	pin("P6", "M9", false, on, now.Add(-48*time.Hour), 86400)
	if got := r.pinnedIDs(group); got != "M2," {
		t.Fatal(got)
	}
	r.view.revoked(group.String(), "M2", "")
	if got := r.pinnedIDs(group); got != "" {
		t.Fatal("pesan yang ditarik tidak lagi disematkan", got)
	}

	// Dari aplikasi, dikirim sebagai sematan sungguhan ke chatnya.
	r.wa.sent = nil
	if err := r.call("pinMessage", map[string]any{"chat": group.String(), "id": "M1", "on": true, "secs": 604800}, nil); err != nil {
		t.Fatal(err)
	}
	m := r.wa.sent[0]
	if p := m.PinInChatMessage; p.GetType() != on || p.GetKey().GetID() != "M1" || p.GetKey().GetFromMe() || p.GetKey().GetParticipant() != sari.String() || m.GetMessageContextInfo().GetMessageAddOnDurationInSecs() != 604800 {
		t.Fatal(m)
	}
	if got := r.pinnedIDs(group); got != "M1," {
		t.Fatal(got)
	}
	_ = r.call("pinMessage", map[string]any{"chat": group.String(), "id": "M1", "on": false}, nil)
	if got := r.pinnedIDs(group); got != "" || r.wa.sent[1].PinInChatMessage.GetType() != off {
		t.Fatal(got)
	}
}

func TestSematanPesanDariRiwayat(t *testing.T) {
	r := newChatRig(t)
	now := r.now()
	at, ms := uint64(now.Add(-time.Hour).Unix()), now.Add(-time.Minute).UnixMilli()
	msg := func(id string, w *waWeb.WebMessageInfo) *waHistorySync.HistorySyncMsg {
		w.Key, w.MessageTimestamp, w.Message = &waCommon.MessageKey{ID: &id}, &at, text(id)
		return &waHistorySync.HistorySyncMsg{Message: w}
	}
	r.chatEvent(&events.HistorySync{Data: &waHistorySync.HistorySync{SyncType: waHistorySync.HistorySync_RECENT.Enum(), Conversations: []*waHistorySync.Conversation{{
		ID: proto.String(group.String()), Messages: []*waHistorySync.HistorySyncMsg{
			msg("H1", &waWeb.WebMessageInfo{PinInChat: &waWeb.PinInChat{Type: waWeb.PinInChat_PIN_FOR_ALL.Enum(), SenderTimestampMS: &ms,
				MessageAddOnContextInfo: &waWeb.MessageAddOnContextInfo{MessageAddOnDurationInSecs: proto.Uint32(86400)}}}),
			msg("H2", &waWeb.WebMessageInfo{MessageAddOns: []*waWeb.MessageAddOn{{MessageAddOnType: waWeb.MessageAddOn_PIN_IN_CHAT.Enum(), SenderTimestampMS: proto.Int64(ms - 5000),
				MessageAddOn: &waE2E.Message{PinInChatMessage: &waE2E.PinInChatMessage{Type: waE2E.PinInChatMessage_PIN_FOR_ALL.Enum()}}}}}),
			msg("H3", &waWeb.WebMessageInfo{}),
		}}}}}, parseWeb)
	if got := r.pinnedIDs(group); got != "H1,H2," {
		t.Fatal(got)
	}
}
