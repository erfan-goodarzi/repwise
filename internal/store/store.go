package store

import (
	"errors"
	"fmt"
	"os"
	"slices"
	"sync"
	"time"
)

var ErrNotFound = errors.New("not found")

type InputError struct{ Message string }

func (e *InputError) Error() string { return e.Message }

func inputError(format string, args ...any) error {
	return &InputError{Message: fmt.Sprintf(format, args...)}
}

type Store struct {
	mu   sync.RWMutex
	path string
	data Data
}

// New loads the workout file or creates it with sample data if it is missing.
func New(path string) (*Store, error) {
	data, err := loadData(path)
	if errors.Is(err, os.ErrNotExist) {
		data = seedData(time.Now())
		if err := writeDataFile(path, data); err != nil {
			return nil, err
		}
	} else if err != nil {
		return nil, err
	}
	return &Store{path: path, data: data}, nil
}

func (s *Store) Snapshot() Data {
	s.mu.RLock()
	defer s.mu.RUnlock()
	return cloneData(s.data)
}

func cloneData(in Data) Data {
	out := Data{
		Exercises: make([]Exercise, len(in.Exercises)),
		Sessions:  make([]Session, len(in.Sessions)),
	}
	for i, e := range in.Exercises {
		out.Exercises[i] = e
		out.Exercises[i].DefaultWeight = cloneFloat(e.DefaultWeight)
	}
	for _, group := range in.Groups {
		group.ExerciseIDs = slices.Clone(group.ExerciseIDs)
		out.Groups = append(out.Groups, group)
	}
	for i, session := range in.Sessions {
		out.Sessions[i] = Session{
			ID:              session.ID,
			Date:            session.Date,
			LoggedExercises: make([]LoggedExercise, len(session.LoggedExercises)),
		}
		for j, le := range session.LoggedExercises {
			copied := LoggedExercise{ExerciseID: le.ExerciseID}
			copied.Sets = make([]Set, len(le.Sets))
			for k, set := range le.Sets {
				copied.Sets[k] = Set{Reps: set.Reps, Weight: cloneFloat(set.Weight)}
			}
			out.Sessions[i].LoggedExercises[j] = copied
		}
	}
	return out
}

func cloneFloat(v *float64) *float64 {
	if v == nil {
		return nil
	}
	copied := *v
	return &copied
}
