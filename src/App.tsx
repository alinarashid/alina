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
import { SwipeHint } from './components/SwipeHint'

export default function App() {
  const [loading, setLoading] = useState(true)
  const finishLoading = useCallback(() => setLoading(false), [])

  // Swipe left anywhere (trackpad or phone) → rocket ride to the workspace.
  // Off until loading is done, so nobody takes off from the loader.
  useEffect(() => {
    if (!loading) return enableSwipeToWarp('/workspace.html')
  }, [loading])
  // …and fetch the little rocket model in the background, so it's ready by then
  useEffect(() => getRocketReady(), [])

  return (
    <>
      <LiquifyLens />
      {loading && <Loader onFinished={finishLoading} />}
      {/* inert while loading: the Tab key can't reach (and scroll to) anything yet */}
      <main {...(loading ? { inert: '' } : {})}>
        <PaintHero />

        {/* Where the dive lands: the walk-through gallery inside the brain. */}
        <Gallery />
      </main>
      {!loading && <SwipeHint />}
    </>
  )
}
