import type { CycleExercise, HabitIconId, HabitType } from '../types/habit';

export interface HabitPreset {
  id: string;
  label: string;
  subtitle: string;
  name: string;
  icon: HabitIconId;
  color: string;
  unitLabel: string;
  type: HabitType;
  startGoal: number;
  step: number;
  minGoal: number;
  maxGoal: number;
  minimumDayValue: number;
  rampUpRule: { hitDaysRequired: number; windowDays: number };
  rampDownRule: { missDaysTrigger: number; windowDays: number };
  cycle?: CycleExercise[];
}

export const HABIT_COLOR_OPTIONS = [
  { name: 'Indigo', value: '#6366F1' },
  { name: 'Emerald', value: '#10B981' },
  { name: 'Cyan', value: '#06B6D4' },
  { name: 'Violet', value: '#8B5CF6' },
  { name: 'Rose', value: '#F43F5E' },
  { name: 'Sky', value: '#38BDF8' },
] as const;

export const HABIT_PRESETS: HabitPreset[] = [
  {
    id: 'dsa',
    label: 'DSA Practice',
    subtitle: '1 problem/day, ramps to 3',
    name: 'DSA Practice',
    icon: 'code',
    color: '#6366F1',
    unitLabel: 'problems',
    type: 'count',
    startGoal: 1,
    step: 1,
    minGoal: 1,
    maxGoal: 3,
    minimumDayValue: 1,
    rampUpRule: { hitDaysRequired: 5, windowDays: 7 },
    rampDownRule: { missDaysTrigger: 2, windowDays: 7 },
  },
  {
    id: 'fitness',
    label: 'Calisthenics',
    subtitle: '5 daily workouts + rotating abs',
    name: 'Calisthenics',
    icon: 'dumbbell',
    color: '#10B981',
    unitLabel: 'workouts',
    type: 'count',
    startGoal: 5,
    step: 1,
    minGoal: 5,
    maxGoal: 5,
    minimumDayValue: 1,
    rampUpRule: { hitDaysRequired: 5, windowDays: 7 },
    rampDownRule: { missDaysTrigger: 2, windowDays: 7 },
    cycle: [
      {
        id: 'cal-pushups',
        name: 'Pushups',
        unitLabel: 'reps',
        currentGoal: 10,
        step: 5,
        minGoal: 5,
        maxGoal: 60,
        minimumDayValue: 5,
        rampUpRule: { hitDaysRequired: 5, windowDays: 7 },
        rampDownRule: { missDaysTrigger: 2, windowDays: 7 },
      },
      {
        id: 'cal-pullups',
        name: 'Pullups',
        unitLabel: 'reps',
        currentGoal: 5,
        step: 2,
        minGoal: 2,
        maxGoal: 30,
        minimumDayValue: 2,
        rampUpRule: { hitDaysRequired: 5, windowDays: 7 },
        rampDownRule: { missDaysTrigger: 2, windowDays: 7 },
      },
      {
        id: 'cal-situps',
        name: 'Situps',
        unitLabel: 'reps',
        currentGoal: 15,
        step: 5,
        minGoal: 10,
        maxGoal: 80,
        minimumDayValue: 5,
        rampUpRule: { hitDaysRequired: 5, windowDays: 7 },
        rampDownRule: { missDaysTrigger: 2, windowDays: 7 },
      },
      {
        id: 'cal-abs',
        name: 'Ab Workout',
        unitLabel: 'reps',
        currentGoal: 15,
        step: 5,
        minGoal: 10,
        maxGoal: 50,
        minimumDayValue: 5,
        rampUpRule: { hitDaysRequired: 5, windowDays: 7 },
        rampDownRule: { missDaysTrigger: 2, windowDays: 7 },
        variants: ['Bicycle Crunches', 'Leg Raises', 'Hollow Hold'],
      },
      {
        id: 'cal-planks',
        name: 'Planks',
        unitLabel: 'sec',
        currentGoal: 30,
        step: 15,
        minGoal: 20,
        maxGoal: 180,
        minimumDayValue: 15,
        rampUpRule: { hitDaysRequired: 5, windowDays: 7 },
        rampDownRule: { missDaysTrigger: 2, windowDays: 7 },
      },
    ],
  },
  {
    id: 'internship',
    label: 'Internship Work',
    subtitle: '30 minutes/day, +15m step',
    name: 'Internship Work',
    icon: 'clock',
    color: '#06B6D4',
    unitLabel: 'minutes',
    type: 'duration',
    startGoal: 30,
    step: 15,
    minGoal: 15,
    maxGoal: 180,
    minimumDayValue: 15,
    rampUpRule: { hitDaysRequired: 5, windowDays: 7 },
    rampDownRule: { missDaysTrigger: 2, windowDays: 7 },
  },
];
