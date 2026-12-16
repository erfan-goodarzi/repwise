package store

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"sort"
)

func loadData(path string) (Data, error) {
	raw, err := os.ReadFile(path)
	if err != nil {
		return Data{}, err
	}

	var data Data
	if err := json.Unmarshal(raw, &data); err != nil {
		return Data{}, fmt.Errorf("read %s: %w", path, err)
	}

	// JSON "null" and missing arrays decode to nil slices. Using empty slices
	// keeps the API consistent: the frontend always receives an array.
	if data.Exercises == nil {
		data.Exercises = []Exercise{}
	}
	if data.Sessions == nil {
		data.Sessions = []Session{}
	}
	sort.Slice(data.Sessions, func(i, j int) bool {
		return data.Sessions[i].Date < data.Sessions[j].Date
	})
	return data, nil
}

func writeDataFile(path string, data Data) error {
	raw, err := json.MarshalIndent(data, "", "  ")
	if err != nil {
		return err
	}
	raw = append(raw, '\n')
	return writeFileAtomic(path, raw)
}

// writeFileAtomic writes to a temporary file in the same folder, syncs it, and
// renames it over the destination. On Unix-like systems rename is atomic, so a
// crash can leave either the old file or the new file, never a half-written one.
func writeFileAtomic(path string, raw []byte) error {
	dir := filepath.Dir(path)
	tmp, err := os.CreateTemp(dir, "."+filepath.Base(path)+".tmp-*")
	if err != nil {
		return err
	}
	tmpName := tmp.Name()

	// Clean up the temp file if anything below fails. After a successful
	// rename this Remove is a harmless "file does not exist" error.
	defer os.Remove(tmpName)

	if _, err := tmp.Write(raw); err != nil {
		tmp.Close()
		return err
	}
	if err := tmp.Sync(); err != nil {
		tmp.Close()
		return err
	}
	if err := tmp.Close(); err != nil {
		return err
	}
	if err := os.Rename(tmpName, path); err != nil {
		return err
	}

	// Best-effort sync of the directory so the rename survives a power cut.
	if d, err := os.Open(dir); err == nil {
		_ = d.Sync()
		_ = d.Close()
	}
	return nil
}

// saveLocked persists the current data. Callers must hold s.mu.
func (s *Store) saveLocked() error {
	return writeDataFile(s.path, s.data)
}
