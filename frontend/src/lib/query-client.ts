import { QueryClient } from "@tanstack/react-query";

// One client per tree: on the server a shared client would leak one visitor's
// cached query data into another visitor's render.
export const createQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: { staleTime: 30_000, refetchOnWindowFocus: false },
    },
  });
