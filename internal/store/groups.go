package store

import (
	"slices"
	"strings"
)

func (s *Store) SaveGroup(id string, input Group) (Group, error) {
	name := strings.TrimSpace(input.Name)
	if name == "" || len([]rune(name)) > 80 {
		return Group{}, inputError("group name must be between 1 and 80 characters")
	}
	if len(input.ExerciseIDs) == 0 {
		return Group{}, inputError("a group needs at least one exercise")
	}

	s.mu.Lock()
	defer s.mu.Unlock()

	index := -1
	previousMembers := make(map[string]bool)
	if id != "" {
		index = slices.IndexFunc(s.data.Groups, func(group Group) bool { return group.ID == id })
		if index == -1 {
			return Group{}, ErrNotFound
		}
		for _, exerciseID := range s.data.Groups[index].ExerciseIDs {
			previousMembers[exerciseID] = true
		}
	} else {
		id = newID("grp")
	}

	allowed := make(map[string]bool, len(s.data.Exercises))
	for _, exercise := range s.data.Exercises {
		allowed[exercise.ID] = !exercise.Archived || previousMembers[exercise.ID]
	}
	seen := make(map[string]bool, len(input.ExerciseIDs))
	for _, exerciseID := range input.ExerciseIDs {
		if !allowed[exerciseID] {
			return Group{}, inputError("exercise %q is unavailable", exerciseID)
		}
		if seen[exerciseID] {
			return Group{}, inputError("the same exercise cannot appear twice in a group")
		}
		seen[exerciseID] = true
	}

	group := Group{ID: id, Name: name, ExerciseIDs: slices.Clone(input.ExerciseIDs)}
	previous := s.data.Groups
	next := slices.Clone(previous)
	if index == -1 {
		next = append(next, group)
	} else {
		next[index] = group
	}
	s.data.Groups = next
	if err := s.saveLocked(); err != nil {
		s.data.Groups = previous
		return Group{}, err
	}
	group.ExerciseIDs = slices.Clone(group.ExerciseIDs)
	return group, nil
}

func (s *Store) DeleteGroup(id string) error {
	s.mu.Lock()
	defer s.mu.Unlock()

	previous := s.data.Groups
	index := slices.IndexFunc(previous, func(group Group) bool { return group.ID == id })
	if index == -1 {
		return ErrNotFound
	}
	s.data.Groups = slices.Delete(slices.Clone(previous), index, index+1)
	if err := s.saveLocked(); err != nil {
		s.data.Groups = previous
		return err
	}
	return nil
}
