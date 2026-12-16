import LoanList from '../prestamos/loan-list';

export default function SupplierLoans({ searchParams }) {
  return <LoanList suppliers searchParams={searchParams} />;
}
