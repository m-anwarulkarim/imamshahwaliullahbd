UPDATE booking_sms_settings
SET confirmed_template = 'অভিনন্দন {name}, আপনার নিবন্ধন নিশ্চিত হয়েছে। এন্ট্রি আইডি: {entry_id}।',
    updated_at = unixepoch()
WHERE id = 1
  AND confirmed_template = 'অভিনন্দন {name}, আপনার বুকিং {booking_code} কনফার্ম হয়েছে।';
