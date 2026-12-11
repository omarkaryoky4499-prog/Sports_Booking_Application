import { roundRating } from '../constants/format';

export interface ReviewStatistics {
  count: number;
  average: number;
  distribution: number[];
}

export function calculateReviewStatistics(reviews: { rating: number }[]): ReviewStatistics {
  const distribution = [5, 4, 3, 2, 1].map((star) => reviews.filter((review) => review.rating === star).length);
  if (reviews.length === 0) {
    return { count: 0, average: 0, distribution };
  }
  const total = reviews.reduce((sum, review) => sum + review.rating, 0);
  return {
    count: reviews.length,
    average: roundRating(total / reviews.length),
    distribution,
  };
}
