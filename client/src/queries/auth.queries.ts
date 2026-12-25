import { queryOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import { getCurrentUser, loginUser, logoutUser, registerUser } from '../api/user.api';
import { login, logout } from '../store/authSlice';
import { useAppDispatch } from '../store/hooks';
import { urlQueryKeys } from './url.queries';

export const authQueryKeys = {
  me: ['auth', 'me'] as const,
};

// Shared query definition used by TanStack Router guards and components
export const authMeQueryOptions = queryOptions({
  queryKey: authQueryKeys.me,
  queryFn: getCurrentUser,
  staleTime: 5 * 60 * 1000, // 5 minutes
  retry: false,
});

// Sign-in mutation: updates both Redux auth store and TanStack Query session cache
export function useLoginMutation() {
  const dispatch = useAppDispatch();
  const qc = useQueryClient();

  return useMutation({
    mutationFn: loginUser,
    onSuccess: (data) => {
      const user = data.user ?? null;
      dispatch(login(user));
      qc.setQueryData(authQueryKeys.me, user);
      qc.removeQueries({ queryKey: urlQueryKeys.all });
    },
  });
}

// Registration mutation (account created; user signs in afterward)
export function useRegisterMutation() {
  return useMutation({
    mutationFn: registerUser,
  });
}

// Logout mutation: clears cookie on server, resets Redux state, and purges private caches
export function useLogoutMutation() {
  const dispatch = useAppDispatch();
  const qc = useQueryClient();

  return useMutation({
    mutationFn: logoutUser,
    onSuccess: () => {
      dispatch(logout());
      qc.setQueryData(authQueryKeys.me, null);
      qc.removeQueries({ queryKey: urlQueryKeys.all });
    },
  });
}
