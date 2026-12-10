import { useEffect } from "react";

import { useAuthStore } from "@/app/store";
import { useCurrentUser } from "../hooks/useAuthQueries";
import { organizationApi } from "@/features/organization/api/organization.api";
import { vendorsApi } from "@/features/vendors/api/vendors.api";

export function AuthInitializer() {
  const { data: user, isError, isLoading, isSuccess } = useCurrentUser();

  const setUser = useAuthStore((state) => state.setUser);
  const clearUser = useAuthStore((state) => state.clearUser);
  const setHydrated = useAuthStore((state) => state.setHydrated);

  const moveLegacyRoute = (slug: string) => {
    if (typeof window !== "undefined" && window.location.pathname.startsWith("/current/")) {
      window.history.replaceState(
        {},
        "",
        `/${slug}${window.location.pathname.slice("/current".length)}${window.location.search}${window.location.hash}`,
      );
    }
  };

  useEffect(() => {
    if (isLoading) {
      setHydrated(false);
      return;
    }

    if (isSuccess && user) {
      setUser(user);
      {
        if (user.organizationSlug) {
          useAuthStore.getState().updateUser({ organizationSlug: user.organizationSlug });
        }
        if (user.vendorSlug) {
          useAuthStore.getState().updateUser({ vendorSlug: user.vendorSlug });
        }

        if (user.organizationId) {
          organizationApi
            .getCurrent()
            .then((profile) => {
              const activeUser = useAuthStore.getState().user;
              if (
                activeUser?.id !== user.id ||
                activeUser.organizationId !== user.organizationId ||
                activeUser.vendorId !== user.vendorId
              ) {
                return;
              }
              useAuthStore.getState().setOrganization(profile);
              const slug = (profile as typeof profile & { slug?: string }).slug;
              if (slug) {
                useAuthStore.getState().updateUser({ organizationSlug: slug });
                moveLegacyRoute(slug);
              }
            })
            .catch(() => undefined);
        } else if (user.vendorId) {
          vendorsApi
            .getCurrent()
            .then((profile) => {
              const activeUser = useAuthStore.getState().user;
              if (
                activeUser?.id !== user.id ||
                activeUser.organizationId !== user.organizationId ||
                activeUser.vendorId !== user.vendorId
              ) {
                return;
              }
              const slug = (profile as typeof profile & { slug?: string }).slug;
              if (slug) {
                useAuthStore.getState().updateUser({ vendorSlug: slug });
                moveLegacyRoute(slug);
              }
            })
            .catch(() => undefined);
        }
      }
      return;
    }

    if (isError) {
      clearUser();
      return;
    }
  }, [clearUser, isError, isLoading, isSuccess, setHydrated, setUser, user]);

  return null;
}
