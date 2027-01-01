package engine

import (
	"sort"
	"strings"
	"time"

	"go.mau.fi/whatsmeow/types"
	"go.mau.fi/whatsmeow/types/events"
)

// Kabar grup baru di komunitas berhenti ditampilkan sesudah sebulan walau belum dibuka.
const linkTTL = 30 * 24 * time.Hour

// linkRow adalah grup yang baru dimasukkan ke komunitas dan belum kamu lihat.
type linkRow struct {
	ID   string `json:"id"`
	Name string `json:"name"`
	At   int64  `json:"at"`
}

// groupLinked mencatat grup yang dimasukkan ke komunitas atau dikeluarkan darinya. Kabarnya bisa datang dari
// komunitasnya atau grup lain di dalamnya, yang menyebut grupnya, atau dari grupnya sendiri, yang menyebut komunitasnya.
func (b *bridge) groupLinked(v *events.GroupInfo) {
	change, on := v.Link, true
	if change == nil {
		change, on = v.Unlink, false
	}
	if change == nil || change.Group.JID.User == "" {
		return
	}
	parent, child, name := v.JID.ToNonAD().String(), change.Group.JID.ToNonAD().String(), change.Group.Name
	x := b.view
	x.mu.Lock()
	defer x.mu.Unlock()
	switch change.Type {
	case types.GroupLinkChangeTypeSub:
	case types.GroupLinkChangeTypeParent:
		parent, child, name = child, parent, ""
	case types.GroupLinkChangeTypeSibling: // dikabarkan lewat grup lain yang sekomunitas
		if x.db.QueryRow(`SELECT parent FROM chats WHERE jid=? AND parent<>''`, parent).Scan(&parent) != nil {
			return
		}
	default:
		return
	}
	if !on {
		x.exec(`UPDATE chats SET parent='', news=0 WHERE jid=? AND parent=?`, child, parent)
		x.exec(`DELETE FROM links WHERE jid=? AND parent=?`, child, parent)
		x.version.Add(1)
		return
	}
	x.exec(`UPDATE chats SET parent=? WHERE jid=?`, parent, child)
	// Yang kamu masukkan sendiri dan grup pengumuman tidak perlu dikabarkan.
	if name = clip(strings.Join(strings.Fields(name), " "), 100); name != "" && !change.Group.IsDefaultSubGroup && (v.Sender == nil || !b.isMe(*v.Sender)) {
		x.exec(`INSERT OR REPLACE INTO links(jid,parent,name,at) VALUES(?,?,?,?)`, child, parent, name, v.Timestamp.Unix())
	}
	x.version.Add(1)
}

// links adalah grup baru yang belum dilihat di tiap komunitas, terbaru lebih dulu.
func (x *inbox) links() map[string][]linkRow {
	out := map[string][]linkRow{}
	rows, err := x.db.Query(`SELECT parent,jid,name,at FROM links WHERE at>? ORDER BY at DESC`, time.Now().Add(-linkTTL).Unix())
	if err != nil {
		return out
	}
	defer rows.Close()
	for rows.Next() {
		var parent string
		var l linkRow
		if rows.Scan(&parent, &l.ID, &l.Name, &l.At) == nil {
			out[parent] = append(out[parent], l)
		}
	}
	return out
}

func (x *inbox) seeLinks(parent string) {
	x.mu.Lock()
	defer x.mu.Unlock()
	if x.exec(`DELETE FROM links WHERE parent=?`, parent) > 0 {
		x.version.Add(1)
	}
}

// otherGroups adalah grup di komunitas itu yang belum kamu ikuti.
func (b *bridge) otherGroups(id string) (any, error) {
	j, err := types.ParseJID(id)
	if err != nil || !b.view.isCommunity(j) {
		return nil, userError("Komunitasnya tidak ditemukan.")
	}
	if b.line.subs == nil {
		return nil, errOffline
	}
	list, err := b.line.subs(j)
	if err != nil {
		logs.add("Isi komunitas gagal diambil, " + err.Error())
		return nil, userError("Grup lainnya gagal diambil, coba lagi.")
	}
	out := []chatRow{}
	for _, g := range list {
		name, yes := strings.Join(strings.Fields(g.Name), " "), 0
		if name == "" || g.IsDefaultSubGroup || b.view.db.QueryRow(`SELECT 1 FROM chats WHERE jid=? AND hidden=0`, g.JID.ToNonAD().String()).Scan(&yes) == nil {
			continue
		}
		out = append(out, chatRow{ID: g.JID.ToNonAD().String(), Name: clip(name, 100), Group: true})
	}
	sort.SliceStable(out, func(i, k int) bool { return strings.ToLower(out[i].Name) < strings.ToLower(out[k].Name) })
	return map[string]any{"groups": out}, nil
}
