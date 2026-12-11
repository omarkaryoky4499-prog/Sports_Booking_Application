export interface FormErrors {
  [field: string]: string | undefined;
}

export interface FormValidation {
  ok: boolean;
  message: string | null;
  fields: FormErrors;
}

export interface ReviewFormInput {
  fieldId: string;
  rating: number | null;
  comment: string;
}

export interface ProfileFormInput {
  fullName: string;
  email: string;
  phone: string;
  city: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NAME_PATTERN = /^[\p{L}][\p{L}\s.'-]{1,59}$/u;
const CITY_PATTERN = /^[\p{L}][\p{L}\s.'-]{1,39}$/u;

export function validateReviewForm(input: ReviewFormInput): FormValidation {
  const fields: FormErrors = {};
  const comment = input.comment.trim();

  if (!input.fieldId.trim()) {
    fields.fieldId = 'Choose a field to review.';
  }
  if (input.rating == null) {
    fields.rating = 'Rating is required.';
  } else if (!Number.isInteger(input.rating) || input.rating < 1 || input.rating > 5) {
    fields.rating = 'Choose a rating from 1 to 5.';
  }
  if (!comment) {
    fields.comment = 'Comment is required.';
  } else if (comment.length < 10) {
    fields.comment = 'Comment must be at least 10 characters.';
  } else if (comment.length > 400) {
    fields.comment = 'Comment must be 400 characters or fewer.';
  }

  return finish(fields);
}

export function validateProfileForm(input: ProfileFormInput): FormValidation {
  const fields: FormErrors = {};
  const fullName = input.fullName.trim();
  const email = input.email.trim();
  const phone = input.phone.trim();
  const city = input.city.trim();
  const digits = phone.match(/\d/g)?.length ?? 0;

  if (!fullName) {
    fields.fullName = 'Name is required.';
  } else if (!NAME_PATTERN.test(fullName)) {
    fields.fullName = 'Enter a name using letters, spaces, or hyphens.';
  }
  if (!email) {
    fields.email = 'Email is required.';
  } else if (!EMAIL_PATTERN.test(email)) {
    fields.email = 'Enter a valid email address.';
  }
  if (!phone) {
    fields.phone = 'Phone is required.';
  } else if (!/^[+0-9][0-9\s()-]*$/.test(phone) || digits < 8 || digits > 15) {
    fields.phone = 'Enter a valid phone number.';
  }
  if (!city) {
    fields.city = 'City is required.';
  } else if (!CITY_PATTERN.test(city)) {
    fields.city = 'Enter a city name using letters.';
  }

  return finish(fields);
}

function finish(fields: FormErrors): FormValidation {
  const messages = Object.values(fields).filter((message): message is string => Boolean(message));
  if (messages.length === 0) {
    return { ok: true, message: null, fields };
  }
  return {
    ok: false,
    message: messages[0] ?? 'Check the form and try again.',
    fields,
  };
}
