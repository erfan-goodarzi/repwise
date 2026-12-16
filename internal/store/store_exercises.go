package store

import (
	"crypto/rand"
	"encoding/hex"
	"fmt"
	"time"
)

func (s *Store) AddExercise(input Exercise) (Exercise, error) {
	clean, err := validateExercise(input)
	if err != nil {
		return Exercise{}, err
	}
	clean.ID = newID("ex")
	clean.Archived = false

	s.mu.Lock()
	defer s.mu.Unlock()
	s.data.Exercises = append(s.data.Exercises, clean)
	if err := s.saveLocked(); err != nil {
		s.data.Exercises = s.data.Exercises[:len(s.data.Exercises)-1]
		return Exercise{}, err
	}
	return clean, nil
}

func (s *Store) UpdateExercise(id string, input Exercise) (Exercise, error) {
	clean, err := validateExercise(input)
	if err != nil {
		return Exercise{}, err
	}

	s.mu.Lock()
	defer s.mu.Unlock()
	for i := range s.data.Exercises {
		if s.data.Exercises[i].ID != id {
			continue
		}
		before := s.data.Exercises[i]
		clean.ID = id
		clean.Archived = before.Archived
		s.data.Exercises[i] = clean
		if err := s.saveLocked(); err != nil {
			s.data.Exercises[i] = before
			return Exercise{}, err
		}
		return clean, nil
	}
	return Exercise{}, ErrNotFound
}

func (s *Store) ArchiveExercise(id string) (Exercise, error) {
	return s.setArchived(id, true)
}

func (s *Store) RestoreExercise(id string) (Exercise, error) {
	return s.setArchived(id, false)
}

func (s *Store) setArchived(id string, archived bool) (Exercise, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	for i := range s.data.Exercises {
		if s.data.Exercises[i].ID != id {
			continue
		}
		before := s.data.Exercises[i].Archived
		s.data.Exercises[i].Archived = archived
		if err := s.saveLocked(); err != nil {
			s.data.Exercises[i].Archived = before
			return Exercise{}, err
		}
		return s.data.Exercises[i], nil
	}
	return Exercise{}, ErrNotFound
}

func newID(prefix string) string {
	bytes := make([]byte, 5)
	if _, err := rand.Read(bytes); err != nil {
		return fmt.Sprintf("%s_%d", prefix, time.Now().UnixNano())
	}
	return prefix + "_" + hex.EncodeToString(bytes)
}
