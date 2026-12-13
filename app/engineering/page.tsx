import EngineeringStudy from './EngineeringStudy'

// 📐 Engineering — a study desk for the three piping positions:
// Piping Materials, Pipe Stress and Piping Layout. Free to read for everyone.
export const metadata = { title: 'Engineering · One Piece Smart Money' }

export default function Engineering() {
  return (
    <>
      <h1 className="ph">Engineering 📐</h1>
      <p className="cap">
        Study desk for piping engineers: materials, pipe stress and layout. Tick each lesson as you finish it, test yourself with
        the flashcards, and use the calculators. Stuck? Ask Captain Bolt in the corner.
      </p>
      <EngineeringStudy />
    </>
  )
}
