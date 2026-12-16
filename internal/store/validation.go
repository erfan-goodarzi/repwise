package store

import (
	"math"
	"strings"
	"time"
)

const (
	maxReps   = 200
	maxWeight = 500 // kilograms
)

func validateReps(reps int) error {
	if reps < 1 || reps > maxReps {
		return inputError("reps must be between 1 and %d", maxReps)
	}
	return nil
}

func validateExercise(input Exercise) (Exercise, error) {
	name := strings.TrimSpace(input.Name)
	if name == "" {
		return Exercise{}, inputError("exercise name is required")
	}
	if len([]rune(name)) > 80 {
		return Exercise{}, inputError("exercise name must be 80 characters or fewer")
	}
	if input.DefaultSets < 1 {
		return Exercise{}, inputError("sets must be at least 1")
	}
	if err := validateReps(input.DefaultReps); err != nil {
		return Exercise{}, err
	}
	weight, err := validateWeight(input.DefaultWeight)
	if err != nil {
		return Exercise{}, err
	}
	return Exercise{
		Name:          name,
		DefaultSets:   input.DefaultSets,
		DefaultReps:   input.DefaultReps,
		DefaultWeight: weight,
	}, nil
}

// validateWeight accepts nil (bodyweight) or a positive finite number. Zero is
// treated as "no weight" so an empty form field never creates a 0 weight set.
func validateWeight(weight *float64) (*float64, error) {
	if weight == nil {
		return nil, nil
	}
	if math.IsNaN(*weight) || math.IsInf(*weight, 0) {
		return nil, inputError("weight must be a number")
	}
	if *weight < 0 {
		return nil, inputError("weight cannot be negative")
	}
	if *weight > maxWeight {
		return nil, inputError("weight cannot exceed %d kg", maxWeight)
	}
	if *weight == 0 {
		return nil, nil
	}
	copied := *weight
	return &copied, nil
}

func validateDate(date string) error {
	if _, err := time.Parse("2006-01-02", date); err != nil {
		return inputError("date must look like YYYY-MM-DD")
	}
	return nil
}

func validateSessionLog(logged []LoggedExercise, exercises []Exercise, previous []LoggedExercise) ([]LoggedExercise, error) {
	if len(logged) == 0 {
		return nil, inputError("a session needs at least one exercise")
	}

	known := make(map[string]bool, len(exercises))
	for _, exercise := range exercises {
		known[exercise.ID] = true
	}

	for _, item := range previous {
		known[item.ExerciseID] = true
	}

	seen := make(map[string]bool, len(logged))
	clean := make([]LoggedExercise, len(logged))
	for i, item := range logged {
		if item.ExerciseID == "" || !known[item.ExerciseID] {
			return nil, inputError("exercise %q does not exist", item.ExerciseID)
		}
		if seen[item.ExerciseID] {
			return nil, inputError("the same exercise cannot appear twice in one session")
		}
		seen[item.ExerciseID] = true
		if len(item.Sets) == 0 {
			return nil, inputError("each exercise needs at least one set")
		}

		sets := make([]Set, len(item.Sets))
		for j, set := range item.Sets {
			if err := validateReps(set.Reps); err != nil {
				return nil, err
			}
			weight, err := validateWeight(set.Weight)
			if err != nil {
				return nil, err
			}
			sets[j] = Set{Reps: set.Reps, Weight: weight}
		}
		clean[i] = LoggedExercise{ExerciseID: item.ExerciseID, Sets: sets}
	}
	return clean, nil
}
