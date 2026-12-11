import { useCallback, useMemo } from 'react';
import { useFocusEffect } from '@react-navigation/native';

import { ReviewModel } from '../models/ReviewModel';
import { fieldService } from '../services/fieldService';
import { reviewService } from '../services/reviewService';
import { calculateReviewStatistics } from '../services/reviewStats';
import { userService } from '../services/userService';
import { FormErrors, validateReviewForm } from '../services/validation';
import { useViewModelSubscription } from './useViewModelSubscription';
import { ViewModel } from './ViewModel';

export interface ReviewFieldOption {
  id: string;
  name: string;
}

export interface ReviewState {
  reviews: ReviewModel[];
  fieldId?: string;
  heading: string;
  average: number;
  distribution: number[];
  fieldOptions: ReviewFieldOption[];
  draftFieldId: string;
  draftRating: number | null;
  draftComment: string;
  fieldErrors: FormErrors;
  formError: string | null;
  saveNotice: string | null;
  submitting: boolean;
}

const initialReviewState: ReviewState = {
  reviews: [],
  heading: 'Player reviews',
  average: 0,
  distribution: [0, 0, 0, 0, 0],
  fieldOptions: [],
  draftFieldId: '',
  draftRating: null,
  draftComment: '',
  fieldErrors: {},
  formError: null,
  saveNotice: null,
  submitting: false,
};

export class ReviewViewModel extends ViewModel<ReviewState> {
  constructor() {
    super(initialReviewState);
  }

  load = (fieldId?: string): void => {
    const reviews = fieldId ? reviewService.getByField(fieldId) : reviewService.getAll();
    const fieldName = reviews[0]?.fieldName;
    const stats = calculateReviewStatistics(reviews);
    const fieldOptions = fieldService.getAll().map((field) => ({ id: field.id, name: field.name }));
    const lockedField = fieldId && fieldOptions.some((field) => field.id === fieldId) ? fieldId : '';
    this.setState({
      reviews,
      fieldId,
      heading: fieldId && fieldName ? fieldName : 'Player reviews',
      average: stats.average,
      distribution: stats.distribution,
      fieldOptions,
      draftFieldId: lockedField || this.state.draftFieldId || fieldOptions[0]?.id || '',
    });
  };

  setDraftField = (draftFieldId: string): void => {
    this.setState({ draftFieldId, formError: null, saveNotice: null, fieldErrors: { ...this.state.fieldErrors, fieldId: undefined } });
  };

  setDraftRating = (draftRating: number): void => {
    this.setState({ draftRating, formError: null, saveNotice: null, fieldErrors: { ...this.state.fieldErrors, rating: undefined } });
  };

  setDraftComment = (draftComment: string): void => {
    this.setState({ draftComment, formError: null, saveNotice: null, fieldErrors: { ...this.state.fieldErrors, comment: undefined } });
  };

  submit = async (): Promise<boolean> => {
    if (this.state.submitting) {
      return false;
    }
    const fieldId = this.state.fieldId || this.state.draftFieldId;
    const validation = validateReviewForm({
      fieldId,
      rating: this.state.draftRating,
      comment: this.state.draftComment,
    });
    if (!validation.ok) {
      this.setState({ fieldErrors: validation.fields, formError: validation.message, saveNotice: null });
      return false;
    }

    this.setState({ submitting: true, formError: null, saveNotice: null });
    try {
      const authorName = userService.getProfile().fullName;
      await reviewService.add({
        fieldId,
        authorName,
        rating: this.state.draftRating ?? 0,
        comment: this.state.draftComment,
      });
      this.load(this.state.fieldId);
      this.setState({
        submitting: false,
        draftRating: null,
        draftComment: '',
        fieldErrors: {},
        formError: null,
        saveNotice: 'Review saved on this device.',
      });
      return true;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'The review could not be saved. Please try again.';
      this.setState({ submitting: false, formError: message });
      return false;
    }
  };
}

export function useReviewsViewModel(fieldId?: string): ReviewViewModel {
  const viewModel = useMemo(() => {
    const next = new ReviewViewModel();
    next.load(fieldId);
    return next;
  }, [fieldId]);
  useViewModelSubscription(viewModel);

  useFocusEffect(
    useCallback(() => {
      viewModel.load(fieldId);
    }, [fieldId, viewModel]),
  );

  return viewModel;
}
