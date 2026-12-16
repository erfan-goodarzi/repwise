package store

import (
	"sort"
)

func (s *Store) UpsertSession(date string, logged []LoggedExercise) (Session, error) {
	if err := validateDate(date); err != nil {
		return Session{}, err
	}

	s.mu.Lock()
	defer s.mu.Unlock()

	var previousLog []LoggedExercise
	for _, existing := range s.data.Sessions {
		if existing.Date == date {
			previousLog = existing.LoggedExercises
			break
		}
	}
	clean, err := validateSessionLog(logged, s.data.Exercises, previousLog)
	if err != nil {
		return Session{}, err
	}
	session := Session{
		ID:              "s_" + date,
		Date:            date,
		LoggedExercises: clean,
	}

	replaced := false
	previous := append([]Session(nil), s.data.Sessions...)
	for i := range s.data.Sessions {
		if s.data.Sessions[i].Date == date {
			s.data.Sessions[i] = session
			replaced = true
			break
		}
	}
	if !replaced {
		s.data.Sessions = append(s.data.Sessions, session)
		sort.Slice(s.data.Sessions, func(i, j int) bool {
			return s.data.Sessions[i].Date < s.data.Sessions[j].Date
		})
	}
	if err := s.saveLocked(); err != nil {
		s.data.Sessions = previous
		return Session{}, err
	}
	return session, nil
}

func (s *Store) DeleteSession(date string) error {
	if err := validateDate(date); err != nil {
		return err
	}

	s.mu.Lock()
	defer s.mu.Unlock()
	kept := make([]Session, 0, len(s.data.Sessions))
	for _, session := range s.data.Sessions {
		if session.Date != date {
			kept = append(kept, session)
		}
	}
	previous := s.data.Sessions
	s.data.Sessions = kept
	if err := s.saveLocked(); err != nil {
		s.data.Sessions = previous
		return err
	}
	return nil
}
