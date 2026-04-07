//go:build windows

package display

import (
	"github.com/MarshalCurrier/mobile-mouse/internal/input"
	"github.com/MarshalCurrier/mobile-mouse/internal/protocol"
)

func GetInfo() protocol.DisplayInfo {
	w, h := input.GetScreenSize()
	return protocol.DisplayInfo{
		TotalWidth:  w,
		TotalHeight: h,
		Screens: []protocol.ScreenInfo{
			{X: 0, Y: 0, W: w, H: h},
		},
	}
}
