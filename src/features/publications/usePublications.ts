import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/features/auth/useAuth';
import {
  getEditorPublication, getPublication, getPublicPerson, listCreditableProfiles, listEditorPublications,
  listPublishedPublications, savePublication, setPublicationState, syncPublicationPeople,
  type PublicationInsert, type PublicationPersonInput,
} from '@/entities/publication/publication.api';
import { publicationKeys } from '@/entities/publication/publication.keys';
import { publicationLocale, type PublicationState } from '@/entities/publication/publication';
import { projectKeys } from '@/entities/project/project.keys';

const PUBLIC_STALE = 10 * 60_000;

export function usePublishedPublications(filter: { category?: string; profileId?: string; limit?: number; enabled?: boolean } = {}) {
  const { i18n } = useTranslation();
  const locale = publicationLocale(i18n.language);
  const { enabled = true, ...query } = filter;
  return useQuery({
    queryKey: publicationKeys.published(locale, query),
    queryFn: () => listPublishedPublications(locale, query),
    staleTime: PUBLIC_STALE,
    enabled,
  });
}

export function usePublication(slug: string | undefined) {
  return useQuery({
    queryKey: publicationKeys.detail(slug ?? ''),
    queryFn: () => getPublication(slug!),
    enabled: !!slug,
    staleTime: PUBLIC_STALE,
  });
}

export function usePublicPerson(slug: string | undefined) {
  return useQuery({
    queryKey: publicationKeys.person(slug ?? ''),
    queryFn: () => getPublicPerson(slug!),
    enabled: !!slug,
    staleTime: PUBLIC_STALE,
  });
}

function useEditorId() {
  const { user } = useAuth();
  return user?.id ?? '';
}

export function useEditorPublications() {
  const userId = useEditorId();
  return useQuery({ queryKey: publicationKeys.editorList(userId), queryFn: listEditorPublications, enabled: !!userId });
}

export function useEditorPublication(id: string | null) {
  const userId = useEditorId();
  return useQuery({
    queryKey: publicationKeys.editorDetail(userId, id ?? ''),
    queryFn: () => getEditorPublication(id!),
    enabled: !!userId && !!id,
  });
}

export function useCreditableProfiles() {
  const userId = useEditorId();
  return useQuery({ queryKey: publicationKeys.editorProfiles(userId), queryFn: listCreditableProfiles, enabled: !!userId });
}

function useInvalidatePublications() {
  const client = useQueryClient();
  const userId = useEditorId();
  return () => Promise.all([
    client.invalidateQueries({ queryKey: publicationKeys.editorAll(userId) }),
    client.invalidateQueries({ queryKey: publicationKeys.all() }),
    client.invalidateQueries({ queryKey: projectKeys.publicDirectory() }),
  ]);
}

export function useSavePublication() {
  const invalidate = useInvalidatePublications();
  return useMutation({
    mutationFn: async ({ id, values, people, currentPeople }: {
      id: string | null; values: PublicationInsert; people: PublicationPersonInput[]; currentPeople: PublicationPersonInput[];
    }) => {
      const savedId = await savePublication(id, values);
      await syncPublicationPeople(savedId, currentPeople, people);
      return savedId;
    },
    onSuccess: invalidate,
  });
}

export function useSetPublicationState() {
  const invalidate = useInvalidatePublications();
  return useMutation({
    mutationFn: ({ id, state }: { id: string; state: PublicationState }) => setPublicationState(id, state),
    onSuccess: invalidate,
  });
}
