import { toIsoDate } from '../constants/format';
import { ReviewModel, ReviewSeed } from '../models/ReviewModel';
import { localDataStore } from './localDataStore';
import { calculateReviewStatistics } from './reviewStats';
import { validateReviewForm } from './validation';

export interface CreateReviewInput {
  fieldId: string;
  authorName: string;
  rating: number;
  comment: string;
}

export class ReviewService {
  getAll(): ReviewModel[] {
    return localDataStore.reviews.map((review) => this.toModel(review)).sort((a, b) => b.date.localeCompare(a.date));
  }

  getByField(fieldId: string): ReviewModel[] {
    return this.getAll().filter((review) => review.fieldId === fieldId);
  }

  getByAuthor(authorName: string): ReviewModel[] {
    return this.getAll().filter((review) => review.authorName === authorName);
  }

  getAverage(reviews: { rating: number }[]): number {
    return calculateReviewStatistics(reviews).average;
  }

  async add(input: CreateReviewInput): Promise<ReviewModel> {
    const validation = validateReviewForm({
      fieldId: input.fieldId,
      rating: input.rating,
      comment: input.comment,
    });
    if (!validation.ok) {
      throw new Error(validation.message ?? 'Check the review and try again.');
    }

    const field = localDataStore.fields.find((item) => item.id === input.fieldId);
    if (!field) {
      throw new Error('That field is no longer available.');
    }
    if (!input.authorName.trim()) {
      throw new Error('A profile name is required before posting a review.');
    }

    const review: ReviewSeed = {
      id: `rev-${Date.now()}`,
      fieldId: field.id,
      authorName: input.authorName.trim(),
      rating: input.rating,
      comment: input.comment.trim(),
      date: toIsoDate(new Date()),
    };

    const previous = localDataStore.reviews;
    localDataStore.reviews = [review, ...previous];
    try {
      await localDataStore.persistReviews();
    } catch {
      localDataStore.reviews = previous;
      throw new Error('The review could not be saved. Please try again.');
    }
    return this.toModel(review);
  }

  private toModel(review: ReviewSeed): ReviewModel {
    const field = localDataStore.fields.find((item) => item.id === review.fieldId);
    return {
      ...review,
      fieldName: field?.name ?? 'Field',
    };
  }
}

export const reviewService = new ReviewService();
