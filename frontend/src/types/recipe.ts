export type RecipeDifficulty = 'easy' | 'medium' | 'hard'

export type IngredientCategory =
  | 'produce'
  | 'meat_egg'
  | 'seafood'
  | 'dairy_staple'
  | 'seasoning'
  | 'other'

export interface DishRecipeIngredient {
  id: string
  groupName: string | null
  name: string
  quantity: number | null
  unit: string | null
  quantityText: string | null
  prepNote: string | null
  category: IngredientCategory
  isOptional: boolean
  sortOrder: number
}

export interface DishRecipeStep {
  id: string
  sectionName: string | null
  instruction: string
  imageUrl: string | null
  imageObjectKey: string | null
  tip: string | null
  durationSeconds: number | null
  sortOrder: number
}

export interface DishRecipe {
  id: string
  dishId: string
  version: number
  servings: number
  prepMinutes: number | null
  cookMinutes: number | null
  totalMinutes: number | null
  difficulty: RecipeDifficulty | null
  sourceName: string | null
  sourceUrl: string | null
  notes: string | null
  ingredients: DishRecipeIngredient[]
  steps: DishRecipeStep[]
  createdAt: string
  updatedAt: string
}

export interface AdminDishRecipeEnvelope {
  dishId: string
  dishName: string
  recipe: DishRecipe | null
}

export interface LatestAdjustReview {
  id: string
  orderId: string
  note: string
  updatedAt: string
}

export interface OrderCookingPackItem {
  orderItemId: string
  dishId: string
  dishName: string
  dishImageUrl: string | null
  dishDescription: string
  dishTags: string[]
  quantity: number
  recipe: DishRecipe | null
  latestAdjustReview: LatestAdjustReview | null
}

export interface OrderCookingPack {
  orderId: string
  mealLabel: string
  status: string
  note: string | null
  items: OrderCookingPackItem[]
}

export interface UpsertDishRecipeIngredientInput {
  groupName?: string | null
  name: string
  quantity?: number | null
  unit?: string | null
  quantityText?: string | null
  prepNote?: string | null
  category?: IngredientCategory
  isOptional?: boolean
}

export interface UpsertDishRecipeStepInput {
  sectionName?: string | null
  instruction: string
  imageUrl?: string | null
  imageObjectKey?: string | null
  tip?: string | null
  durationSeconds?: number | null
}

export interface UpsertDishRecipePayload {
  expectedVersion?: number
  servings?: number
  prepMinutes?: number | null
  cookMinutes?: number | null
  difficulty?: RecipeDifficulty | null
  sourceName?: string | null
  sourceUrl?: string | null
  notes?: string | null
  ingredients: UpsertDishRecipeIngredientInput[]
  steps: UpsertDishRecipeStepInput[]
}

export interface ShoppingListSourceEntry {
  orderId?: string | null
  dishId?: string | null
  dishName: string
  quantity?: number | null
  unit?: string | null
  quantityText?: string | null
}

export interface ShoppingListItem {
  id: string
  name: string
  category: IngredientCategory
  quantity: number | null
  unit: string | null
  quantityText: string | null
  note: string | null
  isChecked: boolean
  checkedAt: string | null
  isManual: boolean
  sourceEntries: ShoppingListSourceEntry[]
  sortOrder: number
  createdAt: string
  updatedAt: string
}

export interface ShoppingListResponse {
  items: ShoppingListItem[]
  uncheckedCount: number
  checkedCount: number
  totalCount: number
}

export interface PreviewShoppingListCandidate {
  key: string
  name: string
  category: IngredientCategory
  quantity: number | null
  unit: string | null
  quantityText: string | null
  prepNote: string | null
  isOptional: boolean
  defaultSelected: boolean
  sourceEntries: ShoppingListSourceEntry[]
}

export interface PreviewShoppingListResponse {
  sourceLabel: string
  alreadyImportedOrder: boolean
  dishesWithoutRecipe: string[]
  items: PreviewShoppingListCandidate[]
}

export interface ImportShoppingListItemInput {
  name: string
  category?: IngredientCategory
  quantity?: number | null
  unit?: string | null
  quantityText?: string | null
  note?: string | null
  sourceEntries?: ShoppingListSourceEntry[]
}
