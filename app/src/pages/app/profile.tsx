import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Save } from 'lucide-react';
import { Button } from '@/components/common/button';
import { AlertMessage, Spinner } from '@/components/common/feedback';
import { Field, Input, Textarea } from '@/components/common/input';
import { PageHeader } from '@/components/dashboard/page-header';
import { Card, CardContent } from '@/components/common/card';
import { useAuth } from '@/contexts/auth-context';
import { profileApi } from '@/services/profiles';
import type { Profile } from '@/types';

const profileSchema = z.object({
  full_name: z.string().max(120, 'Name is too long'),
  email: z.string().email('Enter a valid email address'),
  phone: z
    .string()
    .max(30, 'Phone number is too long')
    .refine((v) => v === '' || /^[+()\-.\s\d]+$/.test(v), 'Enter a valid phone number'),
  location: z.string().max(120, 'Location is too long'),
  professional_title: z.string().max(120, 'Title is too long'),
  summary: z.string().max(2000, 'Summary is too long (2000 characters max)'),
});

type ProfileForm = z.infer<typeof profileSchema>;

export default function ProfilePage() {
  const { user } = useAuth();
  const userId = user?.id;

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<ProfileForm>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      full_name: '',
      email: '',
      phone: '',
      location: '',
      professional_title: '',
      summary: '',
    },
  });

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;

    profileApi
      .get(userId)
      .then((profile) => {
        if (cancelled || !profile) return;
        reset({
          full_name: profile.full_name ?? '',
          email: profile.email ?? '',
          phone: profile.phone ?? '',
          location: profile.location ?? '',
          professional_title: profile.professional_title ?? '',
          summary: profile.summary ?? '',
        });
      })
      .catch((err) => {
        if (!cancelled) setLoadError(err instanceof Error ? err.message : 'Failed to load profile.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [userId, reset]);

  const onSubmit = handleSubmit(async (values) => {
    if (!userId) return;
    setSaveError(null);
    setSaved(false);
    try {
      const updated: Profile = await profileApi.update(userId, {
        full_name: values.full_name.trim(),
        email: values.email.trim(),
        phone: values.phone.trim() || null,
        location: values.location.trim() || null,
        professional_title: values.professional_title.trim() || null,
        summary: values.summary.trim() || null,
      });
      reset({
        full_name: updated.full_name ?? '',
        email: updated.email ?? '',
        phone: updated.phone ?? '',
        location: updated.location ?? '',
        professional_title: updated.professional_title ?? '',
        summary: updated.summary ?? '',
      });
      setSaved(true);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to save profile.');
    }
  });

  if (loading) return <Spinner fullPage label="Loading profile…" />;

  if (loadError) return <AlertMessage variant="error">{loadError}</AlertMessage>;

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader
        title="My Profile"
        description="Your professional details power job matching and application documents."
      />

      {saveError ? <AlertMessage variant="error">{saveError}</AlertMessage> : null}
      {saved ? (
        <AlertMessage variant="success">Profile saved successfully.</AlertMessage>
      ) : null}

      <Card>
        <CardContent className="pt-6">
          <form onSubmit={onSubmit} className="space-y-5" noValidate>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Full name" htmlFor="full_name" error={errors.full_name?.message}>
                <Input id="full_name" type="text" placeholder="Jane Smith" {...register('full_name')} />
              </Field>
              <Field label="Email" htmlFor="email" error={errors.email?.message}>
                <Input
                  id="email"
                  type="email"
                  placeholder="you@example.com"
                  {...register('email')}
                />
              </Field>
              <Field label="Phone" htmlFor="phone" error={errors.phone?.message}>
                <Input id="phone" type="tel" placeholder="+1 555 000 1234" {...register('phone')} />
              </Field>
              <Field label="Location" htmlFor="location" error={errors.location?.message}>
                <Input
                  id="location"
                  type="text"
                  placeholder="San Francisco, CA"
                  {...register('location')}
                />
              </Field>
            </div>
            <Field
              label="Professional title"
              htmlFor="professional_title"
              error={errors.professional_title?.message}
              hint="Example: Senior Product Manager"
            >
              <Input
                id="professional_title"
                type="text"
                placeholder="Your current or target role"
                {...register('professional_title')}
              />
            </Field>
            <Field
              label="Summary"
              htmlFor="summary"
              error={errors.summary?.message}
              hint="A short professional overview used in generated documents."
            >
              <Textarea
                id="summary"
                rows={5}
                placeholder="Briefly describe your experience, strengths, and what you're looking for…"
                {...register('summary')}
              />
            </Field>
            <div className="flex items-center gap-3">
              <Button type="submit" disabled={isSubmitting || !isDirty}>
                <Save className="h-4 w-4" aria-hidden />
                {isSubmitting ? 'Saving…' : 'Save changes'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
