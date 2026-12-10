/**
 * Clinic details printed on document headers (issue slips, purchase orders).
 * Empty fields are simply not printed: fill in the address, phone, VAT and CR numbers
 * before sending real purchase orders to suppliers.
 */
export const CLINIC = {
  nameAr: "مجمع ابتسامتي لطب الأسنان",
  nameEn: "Ebtisamaty Dental Complex",
  addressAr:
    "الرياض - حي الملقا - شارع الأمير تركي بن عبدالعزيز الأول - مقابل مركز صحي الملقا",
  addressEn:
    "Riyadh - Al-Malaqah District - Prince Turki bin Abdulaziz First Street - Next to Al-Malaqah Health Center",
  phone: "+966 55 555 5555",
  email: "info@ebtisamaty.sa",
  /** Saudi VAT registration number (15 digits). */
  vatNumber: "300000000000003",
  /** Commercial registration (السجل التجاري). */
  crNumber: "1011111111",
};
