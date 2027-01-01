package engine

import (
	"context"
	"strings"
	"time"

	"go.mau.fi/whatsmeow"
	"go.mau.fi/whatsmeow/proto/waE2E"
	"go.mau.fi/whatsmeow/types"
	"google.golang.org/protobuf/proto"
)

// Membuat yang baru, yaitu status, grup, komunitas, dan chat dengan nomor yang belum disimpan.

const (
	statusLongest = 700
	groupLongest  = 100
	oftenDays     = 60
)

// postStatus mengirim status tulisan. Yang melihatnya mengikuti pengaturan privasi status di HP utama.
func (b *bridge) postStatus(ctx context.Context, a chatArgs) (any, error) {
	text := strings.TrimSpace(a.Text)
	if text == "" {
		return nil, userError("Statusnya masih kosong.")
	}
	if len([]rune(text)) > statusLongest {
		return nil, userError("Statusnya terlalu panjang, batasnya 700 huruf.")
	}
	return b.deliverChat(ctx, statusRoom, &waE2E.Message{ExtendedTextMessage: &waE2E.ExtendedTextMessage{Text: proto.String(text),
		BackgroundArgb: proto.Uint32(a.Bg | 0xFF000000), TextArgb: proto.Uint32(0xFFFFFFFF), Font: waE2E.ExtendedTextMessage_SYSTEM_BOLD.Enum()}})
}

// phoneDigits menyeragamkan nomor yang diketik, misalnya 0812 menjadi 62812. Kosong bila bukan nomor telepon.
func phoneDigits(text string) string {
	var d strings.Builder
	for _, r := range text {
		switch {
		case r >= '0' && r <= '9':
			d.WriteRune(r)
		case !strings.ContainsRune(" +-().", r):
			return ""
		}
	}
	n := d.String()
	if strings.HasPrefix(n, "0") {
		n = "62" + n[1:]
	}
	if len(n) < 8 || len(n) > 15 {
		return ""
	}
	return n
}

// lookup memeriksa satu nomor yang diketik. Cuma dikerjakan saat diketuk, bukan selama mengetik.
func (b *bridge) lookup(ctx context.Context, text string) (any, error) {
	n := phoneDigits(text)
	if n == "" {
		return nil, userError("Nomornya belum lengkap.")
	}
	if b.line.lookup == nil {
		return nil, errOffline
	}
	j, in, err := b.line.lookup(ctx, n)
	if err != nil {
		logs.add("Nomor gagal dicek, " + err.Error())
		return nil, userError("Nomornya gagal dicek, coba lagi.")
	}
	if !in {
		return nil, userError("Nomor itu belum memakai WhatsApp.")
	}
	return chatRow{ID: j.ToNonAD().String(), Name: b.nameOf(j, "")}, nil
}

// createGroup membuat grup atau komunitas. Grup pengumuman komunitas dibuat sendiri oleh server.
func (b *bridge) createGroup(a chatArgs) (any, error) {
	name := strings.Join(strings.Fields(a.Name), " ")
	if name == "" {
		return nil, userError("Namanya masih kosong.")
	}
	if len([]rune(name)) > groupLongest {
		return nil, userError("Namanya terlalu panjang, batasnya 100 huruf.")
	}
	req := whatsmeow.ReqCreateGroup{Name: name}
	req.IsParent = a.Parent
	if !a.Parent {
		for _, id := range a.Members {
			j, err := types.ParseJID(id)
			if err != nil || j.User == "" || j.Server != types.DefaultUserServer && j.Server != types.HiddenUserServer || b.isMe(j) {
				continue
			}
			req.Participants = append(req.Participants, j.ToNonAD())
		}
		if len(req.Participants) == 0 {
			return nil, userError("Pilih dulu anggotanya.")
		}
	}
	if b.line.create == nil {
		return nil, errOffline
	}
	g, err := b.line.create(req)
	if err != nil {
		logs.add("Grup gagal dibuat, " + err.Error())
		return nil, userError("Gagal dibuat. Cek sambungannya, lalu coba lagi.")
	}
	if g.Name == "" {
		g.Name = name
	}
	b.learnGroup(g)
	if a.Parent {
		b.learnGroups() // supaya grup pengumumannya ikut muncul
	}
	return chatRow{ID: g.JID.ToNonAD().String(), Name: g.Name, Group: true}, nil
}

// often adalah chat yang paling sering kamu kirimi pesan belakangan ini.
func (x *inbox) often(limit int) []string {
	out := []string{}
	rows, err := x.db.Query(`SELECT m.chat FROM msgs m JOIN chats c ON c.jid=m.chat WHERE m.mine=1 AND m.at>? AND m.chat<>? AND c.name<>''
		GROUP BY m.chat ORDER BY COUNT(*) DESC, MAX(m.at) DESC LIMIT ?`, time.Now().AddDate(0, 0, -oftenDays).Unix(), statusRoom, limit)
	if err != nil {
		return out
	}
	defer rows.Close()
	for rows.Next() {
		var id string
		if rows.Scan(&id) == nil {
			out = append(out, id)
		}
	}
	return out
}
