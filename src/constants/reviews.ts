// Sample reviews shown until real ones are collected. Replace with real customer reviews.
import type { Review } from '@/types/domain'

export const SEED_REVIEWS: Omit<Review, 'at'>[] = [
  { name: 'Ananya Das', stars: 5, text: 'Beautiful ambience and delicious food. Loved the cappuccino!' },
  { name: 'Rahul Roy', stars: 5, text: 'One of the best cafés in town. The staff are very friendly.' },
  { name: 'Priya Sen', stars: 4, text: 'Wonderful experience with tasty food and comfortable seating.' },
  { name: 'Sayan Ghosh', stars: 5, text: 'Perfect place to spend quality time with friends.' },
  { name: 'Riya Mukherjee', stars: 5, text: 'Excellent service and amazing Bengali food. Highly recommended!' },
  { name: 'Arjun Das', stars: 4, text: 'Great atmosphere, good coffee and delicious snacks.' },
]
