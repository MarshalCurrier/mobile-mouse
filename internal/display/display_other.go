//go:build !windows

package display

import (
	"github.com/MarshalCurrier/mobile-mouse/internal/protocol"
)

func GetInfo() protocol.DisplayInfo {
	return protocol.DisplayInfo{
		TotalWidth:  1920,
		TotalHeight: 1080,
		Screens: []protocol.ScreenInfo{
			{X: 0, Y: 0, W: 1920, H: 1080},
		},
	}
}
