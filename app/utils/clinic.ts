/**
 * Clinic details printed on document headers (issue slips, purchase orders).
 * Empty fields are simply not printed: fill in the address, phone, VAT and CR numbers
 * before sending real purchase orders to suppliers.
 */
export const CLINIC = {
  nameAr: 'مجمع ابتسامتي لطب الأسنان',
  nameEn: 'Ebtisamaty Dental Complex',
  addressAr: '',
  addressEn: '',
  phone: '',
  email: '',
  /** Saudi VAT registration number (15 digits). */
  vatNumber: '',
  /** Commercial registration (السجل التجاري). */
  crNumber: '',
}
