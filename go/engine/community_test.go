package engine

import (
	"errors"
	"testing"
	"time"

	"go.mau.fi/whatsmeow/types"
	"go.mau.fi/whatsmeow/types/events"
)

func TestGrupBaruDiKomunitas(t *testing.T) {
	r := newChatRig(t)
	induk, umum, desain := types.NewJID("12077", types.GroupServer), types.NewJID("12078", types.GroupServer), types.NewJID("12079", types.GroupServer)
	r.learnGroup(&types.GroupInfo{JID: induk, GroupName: types.GroupName{Name: "PANITIA ACARA"}, GroupParent: types.GroupParent{IsParent: true}})
	r.learnGroup(&types.GroupInfo{JID: umum, GroupName: types.GroupName{Name: "PANITIA ACARA"}, GroupLinkedParent: types.GroupLinkedParent{LinkedParentJID: induk}, GroupIsDefaultSub: types.GroupIsDefaultSub{IsDefaultSubGroup: true}})
	type isi struct {
		Chats []chatRow
		Links map[string][]linkRow
	}
	get := func() (out isi) {
		if err := r.call("list", nil, &out); err != nil {
			t.Fatal(err)
		}
		return out
	}
	kabar := func(dari types.JID, oleh *types.JID, tipe types.GroupLinkChangeType, g types.JID, name string, masuk bool) {
		c := &types.GroupLinkChange{Type: tipe, Group: types.GroupLinkTarget{JID: g, GroupName: types.GroupName{Name: name}}}
		e := &events.GroupInfo{JID: dari, Sender: oleh, Timestamp: time.Now()}
		if masuk {
			e.Link = c
		} else {
			e.Unlink = c
		}
		r.chatEvent(e, nil)
	}
	kabar(induk, &sari, types.GroupLinkChangeTypeSub, desain, " Desain  poster ", true)
	if l := get().Links[induk.String()]; len(l) != 1 || l[0].Name != "Desain poster" || l[0].ID != desain.String() {
		t.Fatalf("%+v", l)
	}
	for _, c := range get().Chats {
		if c.ID == induk.String() || c.ID == desain.String() {
			t.Fatal("komunitas dan grup yang belum diikuti bukan tempat mengobrol", c)
		}
	}

	// Isi komunitas yang belum diikuti.
	r.line.subs = func(j types.JID) ([]*types.GroupLinkTarget, error) {
		if j != induk {
			return nil, errors.New("salah komunitas")
		}
		return []*types.GroupLinkTarget{{JID: umum, GroupName: types.GroupName{Name: "PANITIA ACARA"}, GroupIsDefaultSub: types.GroupIsDefaultSub{IsDefaultSubGroup: true}}, {JID: desain, GroupName: types.GroupName{Name: "Desain poster"}}}, nil
	}
	var lain struct{ Groups []chatRow }
	if err := r.call("otherGroups", map[string]any{"chat": induk.String()}, &lain); err != nil || len(lain.Groups) != 1 || lain.Groups[0].Name != "Desain poster" {
		t.Fatal(err, lain)
	}
	if r.call("otherGroups", map[string]any{"chat": group.String()}, nil) == nil {
		t.Fatal("grup biasa bukan komunitas")
	}

	// Sesudah bergabung, grupnya langsung masuk ke komunitasnya tanpa menunggu tersambung ulang.
	r.chatEvent(&events.JoinedGroup{GroupInfo: types.GroupInfo{JID: desain, GroupName: types.GroupName{Name: "Desain poster"}, GroupLinkedParent: types.GroupLinkedParent{LinkedParentJID: induk}}}, nil)
	ada := false
	for _, c := range get().Chats {
		ada = ada || c.ID == desain.String() && c.Parent == induk.String()
	}
	if _ = r.call("otherGroups", map[string]any{"chat": induk.String()}, &lain); !ada || len(lain.Groups) != 0 {
		t.Fatal(ada, lain)
	}

	// Dibuka berarti sudah dilihat. Yang dimasukkan sendiri tidak dikabarkan.
	_ = r.call("seeCommunity", map[string]any{"chat": induk.String()}, nil)
	saya := me
	kabar(induk, &saya, types.GroupLinkChangeTypeSub, group, "Kelas E1", true)
	if l := get().Links; len(l) != 0 {
		t.Fatal(l)
	}

	// Kabar yang lewat grup pengumuman tetap masuk ke komunitasnya, yang lewat grup biasa diabaikan.
	kabar(umum, &sari, types.GroupLinkChangeTypeSibling, types.NewJID("12080", types.GroupServer), "Futsal", true)
	kabar(group, &sari, types.GroupLinkChangeTypeSibling, types.NewJID("12081", types.GroupServer), "Nyasar", true)
	if l := get().Links; len(l) != 1 || len(l[induk.String()]) != 1 || l[induk.String()][0].Name != "Futsal" {
		t.Fatal(l)
	}

	// Dikeluarkan dari komunitas, kabarnya datang dari grupnya sendiri.
	kabar(desain, &sari, types.GroupLinkChangeTypeParent, induk, "PANITIA ACARA", false)
	for _, c := range get().Chats {
		if c.ID == desain.String() && c.Parent != "" {
			t.Fatal("harusnya sudah lepas", c)
		}
	}
}
