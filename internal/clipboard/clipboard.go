package clipboard

import (
	"github.com/atotto/clipboard"
)

func Get() (string, error) {
	return clipboard.ReadAll()
}

func Set(text string) error {
	return clipboard.WriteAll(text)
}
