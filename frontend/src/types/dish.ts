export interface Dish {
  id: string
  name: string
  description: string
  imageUrl: string
  tags: string[]
}

export interface DishCategory {
  id: string
  name: string
  dishes: Dish[]
}
