import { Navigate, useLocation } from 'react-router-dom';

export default function ContestIndex() {
  const { search, hash } = useLocation();
  return <Navigate replace to={{ pathname: '/contests', search, hash }} />;
}
