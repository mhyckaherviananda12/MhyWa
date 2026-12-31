package engine

import (
	"encoding/json"
	"strings"
	"sync/atomic"
)

type config struct {
	ChatRead bool `json:"chatRead"` // kirim tanda dibaca saat chat dibuka di aplikasi
}

var cfgValue atomic.Pointer[config]

// Configure memasang pilihan dari aplikasi, berbentuk JSON.
func Configure(jsonText string) error {
	c := &config{}
	if strings.TrimSpace(jsonText) != "" {
		if err := json.Unmarshal([]byte(jsonText), c); err != nil {
			return err
		}
	}
	cfgValue.Store(c)
	return nil
}

func cfg() config {
	if p := cfgValue.Load(); p != nil {
		return *p
	}
	return config{}
}
