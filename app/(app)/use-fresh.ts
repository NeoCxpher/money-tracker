'use client'

import { useCallback, useLayoutEffect, useRef } from 'react'

/**
 * Saving a spend also brings fresh data, which can appear a moment after the save itself is done.
 * Call `track()` before saving, and pass what should happen once that data is on screen to what it
 * returns. `data` is anything the server sends anew each time.
 */
export function useFresh(data: unknown) {
  const version = useRef(0)
  const jobs = useRef<(() => void)[]>([])

  // Before the browser paints, so nothing is ever shown twice or missing in between.
  useLayoutEffect(() => {
    version.current++
    jobs.current.splice(0).forEach((job) => job())
  }, [data])

  return useCallback(() => {
    const before = version.current
    return (job: () => void) => {
      if (version.current === before) jobs.current.push(job)
      else job()
    }
  }, [])
}
