export type Contact = {
  uid: string;
  fullName: string;
  emails: string[] | null;
  phoneNumbers: string[] | null;
  socials: string[] | null;
  birthDate: string | null;
  birthDateFormatted: string | null;
  origin: string | null;
  notes: string | null;
  thumbUrl: string | null;
  createdAt: string;
  updatedAt: string;
};
