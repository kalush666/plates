import type { ExerciseKind } from './types'

export const MUSCLE_GROUPS = ['chest', 'back', 'shoulders', 'biceps', 'triceps', 'forearms', 'quads', 'hamstrings', 'glutes', 'calves', 'core'] as const
export const EQUIPMENT = ['barbell', 'dumbbell', 'machine', 'cable', 'bodyweight', 'kettlebell', 'other'] as const

type Row = [name: string, muscles: string, equipment: string, kind?: ExerciseKind, aliases?: string]
const W: ExerciseKind = 'weighted'

// muscles and aliases are comma-separated to keep the table readable.
const ROWS: Row[] = [
  // chest
  ['Bench press', 'chest,triceps,shoulders', 'barbell', W, 'bench,flat bench,barbell bench press'],
  ['Incline bench press', 'chest,shoulders,triceps', 'barbell', W, 'incline barbell press'],
  ['Dumbbell bench press', 'chest,triceps,shoulders', 'dumbbell', W, 'db bench'],
  ['Incline dumbbell press', 'chest,shoulders,triceps', 'dumbbell', W, 'incline db press'],
  ['Dumbbell fly', 'chest', 'dumbbell', W, 'chest fly,db fly'],
  ['Cable fly', 'chest', 'cable', W, 'cable crossover'],
  ['Pec deck', 'chest', 'machine', W, 'machine fly,butterfly'],
  ['Chest press machine', 'chest,triceps', 'machine', W],
  ['Push-up', 'chest,triceps,shoulders', 'bodyweight', 'bodyweight', 'pushup,press-up'],
  ['Dip', 'chest,triceps', 'bodyweight', 'bodyweight', 'chest dip,parallel bar dip'],
  ['Assisted dip', 'chest,triceps', 'machine', 'assisted'],
  // back
  ['Deadlift', 'back,hamstrings,glutes', 'barbell', W, 'conventional deadlift'],
  ['Sumo deadlift', 'glutes,hamstrings,back', 'barbell', W],
  ['Trap bar deadlift', 'quads,glutes,back', 'barbell', W, 'hex bar deadlift'],
  ['Rack pull', 'back,glutes', 'barbell', W],
  ['Barbell row', 'back,biceps', 'barbell', W, 'bent over row,bb row'],
  ['Pendlay row', 'back,biceps', 'barbell', W],
  ['Dumbbell row', 'back,biceps', 'dumbbell', W, 'one arm row,db row'],
  ['T-bar row', 'back,biceps', 'barbell', W, 'tbar row'],
  ['Seated cable row', 'back,biceps', 'cable', W, 'cable row,seated row'],
  ['Inverted row', 'back,biceps', 'bodyweight', 'bodyweight', 'bodyweight row'],
  ['Pull-up', 'back,biceps', 'bodyweight', 'bodyweight', 'pullup'],
  ['Chin-up', 'back,biceps', 'bodyweight', 'bodyweight', 'chinup'],
  ['Assisted pull-up', 'back,biceps', 'machine', 'assisted', 'assisted pullup'],
  ['Lat pulldown', 'back,biceps', 'cable', W, 'pulldown'],
  ['Straight-arm pulldown', 'back', 'cable', W],
  ['Back extension', 'back,glutes,hamstrings', 'bodyweight', W, 'hyperextension'],
  ['Shrug', 'back,forearms', 'dumbbell', W, 'dumbbell shrug,barbell shrug'],
  // shoulders
  ['Overhead press', 'shoulders,triceps', 'barbell', W, 'ohp,military press,shoulder press'],
  ['Dumbbell shoulder press', 'shoulders,triceps', 'dumbbell', W, 'db shoulder press,seated dumbbell press'],
  ['Machine shoulder press', 'shoulders,triceps', 'machine', W],
  ['Arnold press', 'shoulders,triceps', 'dumbbell', W],
  ['Lateral raise', 'shoulders', 'dumbbell', W, 'side raise,side lateral raise'],
  ['Cable lateral raise', 'shoulders', 'cable', W],
  ['Front raise', 'shoulders', 'dumbbell', W],
  ['Rear delt fly', 'shoulders,back', 'dumbbell', W, 'reverse fly'],
  ['Face pull', 'shoulders,back', 'cable', W],
  ['Upright row', 'shoulders,back', 'barbell', W],
  // arms
  ['Barbell curl', 'biceps', 'barbell', W, 'bb curl,ez bar curl'],
  ['Dumbbell curl', 'biceps', 'dumbbell', W, 'bicep curl,db curl'],
  ['Hammer curl', 'biceps,forearms', 'dumbbell', W],
  ['Incline dumbbell curl', 'biceps', 'dumbbell', W],
  ['Preacher curl', 'biceps', 'barbell', W],
  ['Cable curl', 'biceps', 'cable', W],
  ['Triceps pushdown', 'triceps', 'cable', W, 'tricep pushdown,pushdown'],
  ['Skull crusher', 'triceps', 'barbell', W, 'lying triceps extension'],
  ['Overhead triceps extension', 'triceps', 'dumbbell', W, 'french press'],
  ['Close-grip bench press', 'triceps,chest', 'barbell', W, 'cgbp'],
  ['Bench dip', 'triceps', 'bodyweight', 'bodyweight'],
  ['Wrist curl', 'forearms', 'dumbbell', W],
  ['Farmer\'s carry', 'forearms,core', 'dumbbell', W, 'farmers walk'],
  // legs
  ['Squat', 'quads,glutes', 'barbell', W, 'back squat,barbell squat'],
  ['Front squat', 'quads,glutes,core', 'barbell', W],
  ['Goblet squat', 'quads,glutes', 'dumbbell', W],
  ['Hack squat', 'quads', 'machine', W],
  ['Smith machine squat', 'quads,glutes', 'machine', W],
  ['Leg press', 'quads,glutes', 'machine', W],
  ['Leg extension', 'quads', 'machine', W],
  ['Bulgarian split squat', 'quads,glutes', 'dumbbell', W, 'split squat'],
  ['Lunge', 'quads,glutes', 'dumbbell', W],
  ['Walking lunge', 'quads,glutes', 'dumbbell', W],
  ['Step-up', 'quads,glutes', 'dumbbell', W, 'step up'],
  ['Romanian deadlift', 'hamstrings,glutes,back', 'barbell', W, 'rdl,stiff leg deadlift'],
  ['Lying leg curl', 'hamstrings', 'machine', W, 'leg curl,hamstring curl'],
  ['Seated leg curl', 'hamstrings', 'machine', W],
  ['Good morning', 'hamstrings,back,glutes', 'barbell', W],
  ['Hip thrust', 'glutes,hamstrings', 'barbell', W, 'barbell hip thrust'],
  ['Glute bridge', 'glutes,hamstrings', 'bodyweight', W],
  ['Hip abduction machine', 'glutes', 'machine', W],
  ['Kettlebell swing', 'glutes,hamstrings,back', 'kettlebell', W, 'kb swing'],
  ['Standing calf raise', 'calves', 'machine', W, 'calf raise'],
  ['Seated calf raise', 'calves', 'machine', W],
  // core
  ['Plank', 'core', 'bodyweight', 'bodyweight'],
  ['Side plank', 'core', 'bodyweight', 'bodyweight'],
  ['Crunch', 'core', 'bodyweight', 'bodyweight'],
  ['Sit-up', 'core', 'bodyweight', 'bodyweight', 'situp'],
  ['Hanging leg raise', 'core', 'bodyweight', 'bodyweight', 'leg raise'],
  ['Cable crunch', 'core', 'cable', W],
  ['Ab wheel rollout', 'core', 'other', 'bodyweight', 'ab roller'],
  ['Russian twist', 'core', 'bodyweight', W],
]

export const exerciseId = (name: string) => `ex-${name.toLowerCase().replace(/\W+/g, '-')}`

export const SEED_EXERCISES = ROWS.map(([name, muscles, equipment, kind = W, aliases = '']) => ({
  id: exerciseId(name),
  name,
  muscleGroups: muscles.split(','),
  equipment,
  kind,
  isCustom: false,
  aliases: aliases ? aliases.split(',') : [],
}))
