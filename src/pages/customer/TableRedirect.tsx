import { useEffect } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router'
import { SITE } from '@/constants/site'
import { pad2 } from '@/utils/format'
import { useStore } from '@/context/StoreProvider'

/** QR codes point here: /t/5 stores the table and opens the menu. No login. */
export default function TableRedirect() {
  const { n } = useParams()
  const nav = useNavigate()
  const { setTable, toast } = useStore()
  const num = Number(n)
  const valid = Number.isInteger(num) && num >= 1 && num <= SITE.tables
  useEffect(() => {
    if (!valid) return
    setTable(num)
    toast(`Welcome! Table ${pad2(num)}`)
    nav('/menu', { replace: true })
  }, [valid, num, nav, setTable, toast])
  return valid ? null : <Navigate to="/menu" replace />
}
