// The whole site.
// The hero starts rendering right away (behind the loader), so the
// liquid is already moving when the curtain lifts.
import { useCallback, useEffect, useState } from 'react'
import { enableSwipeToWarp } from './warp/swipe'
import { getRocketReady } from './warp/warp'
import { Loader } from './components/Loader'
import { LiquifyLens } from './components/LiquifyLens'
import { PaintHero } from './components/PaintHero'
import { Gallery } from './components/Gallery'

export default function App() {
  const [loading, setLoading] = useState(true)
  const finishLoading = useCallback(() => setLoading(false), [])

  // Swipe left anywhere (trackpad or phone) → rocket ride to the workspace
  useEffect(() => enableSwipeToWarp('/workspace.html'), [])
  // …and fetch the little rocket model in the background, so it's ready by then
  useEffect(() => getRocketReady(), [])

  return (
    <>
      <LiquifyLens />
      {loading && <Loader onFinished={finishLoading} />}
      <main>
        <PaintHero />

        {/* Where the dive lands: the walk-through gallery inside the brain. */}
        <Gallery />
      </main>
    </>
  )
}
