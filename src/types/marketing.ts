export interface CouponPlan {
  id: string
  name: string
  discount: string
  audience: string
  risk: 'low' | 'medium' | 'high'
  copyTitle?: string
}

export interface ComboPlan {
  id: string
  name: string
  price: number
  originalPrice: number
  margin: string
  coupon?: string
}
