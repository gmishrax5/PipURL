import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useDispatch } from 'react-redux'
import { login, logout } from '../../store/slice/authSlice.js'
import { createShortUrl, deleteShortUrl, getMyShortUrls } from '../api/shortUrlApi.js'
import { getCurrentUser, loginUser, logoutUser, registerUser } from '../api/user.api.js'

export const authQueryKeys = {
  me: ['auth', 'me'],
}

export const urlQueryKeys = {
  all: ['urls'],
  mine: ['urls', 'mine'],
}

// Shared query definition used by both TanStack Router loaders/guards and React components
export const authMeQueryOptions = queryOptions({
  queryKey: authQueryKeys.me,
  queryFn: getCurrentUser,
  staleTime: 5 * 60 * 1000, // 5 minutes
  retry: false,
})

export const myUrlsQueryOptions = queryOptions({
  queryKey: urlQueryKeys.mine,
  queryFn: getMyShortUrls,
  staleTime: 30 * 1000,
  refetchOnWindowFocus: true,
})

// Query hook for reading the signed-in user's links on DashboardPage
export function useMyUrlsQuery() {
  return useQuery(myUrlsQueryOptions)
}

// Sign-in mutation: updates both Redux auth store and TanStack Query session cache
export function useLoginMutation() {
  const dispatch = useDispatch()
  const qc = useQueryClient()

  return useMutation({
    mutationFn: loginUser,
    onSuccess: (data) => {
      const user = data?.user ?? null
      dispatch(login(user))
      qc.setQueryData(authQueryKeys.me, user)
    },
  })
}

// Registration mutation (account created; user signs in afterward)
export function useRegisterMutation() {
  return useMutation({
    mutationFn: registerUser,
  })
}

// Logout mutation: clears cookie on server, resets Redux state, and purges private Query caches
export function useLogoutMutation() {
  const dispatch = useDispatch()
  const qc = useQueryClient()

  return useMutation({
    mutationFn: logoutUser,
    onSuccess: () => {
      dispatch(logout())
      qc.setQueryData(authQueryKeys.me, null)
      qc.removeQueries({ queryKey: urlQueryKeys.all })
    },
  })
}

// URL creation mutation: invalidates the user's URL list so Dashboard stays fresh
export function useCreateShortUrlMutation() {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: createShortUrl,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: urlQueryKeys.mine })
    },
  })
}

// URL deletion mutation: refreshes the user's URL list after deleting
export function useDeleteShortUrlMutation() {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: deleteShortUrl,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: urlQueryKeys.mine })
    },
  })
}
