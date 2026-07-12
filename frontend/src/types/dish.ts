export interface Dish {
  id: string
  name: string
  description: string
  imageUrl: string
  tags: string[]
}

export interface DishImage {
  id: string
  imageUrl: string
  sortOrder: number
}

export interface DishDetail extends Dish {
  images: DishImage[]
}

export interface DishCategory {
  id: string
  name: string
  dishes: Dish[]
}
