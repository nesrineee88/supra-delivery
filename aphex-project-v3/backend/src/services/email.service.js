// Service d'envoi d'emails (notifications de livraison)
const nodemailer = require('nodemailer');
require('dotenv').config();

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASSWORD,
  },
});

async function envoyerCodeSuivi(emailDestinataire, nomDestinataire, codeSuivi) {
  if (!emailDestinataire) return; // pas d'email fourni, on n'envoie rien

  try {
    await transporter.sendMail({
      from: `"SUPRA DELIVERY" <${process.env.EMAIL_USER}>`,
      to: emailDestinataire,
      subject: `Votre code de suivi SUPRA DELIVERY : ${codeSuivi}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 480px; margin: auto;">
          <div style="background: linear-gradient(135deg, #6A1FB0, #9B5DE5); padding: 24px; border-radius: 12px 12px 0 0; text-align: center;">
            <h1 style="color: white; margin: 0; letter-spacing: 2px;">APHEX</h1>
          </div>
          <div style="border: 1px solid #eee; border-top: none; padding: 24px; border-radius: 0 0 12px 12px;">
            <p>Bonjour ${nomDestinataire},</p>
            <p>Votre livraison a été enregistrée. Voici votre code de suivi :</p>
            <div style="background: #f7f4fb; border-radius: 8px; padding: 16px; text-align: center; margin: 16px 0;">
              <span style="font-size: 22px; font-weight: bold; color: #6A1FB0; letter-spacing: 1px;">${codeSuivi}</span>
            </div>
            <p>Utilisez ce code dans l'application SUPRA DELIVERY pour suivre votre livraison en temps réel.</p>
          </div>
        </div>
      `,
    });
    console.log(`📧 Email envoyé à ${emailDestinataire}`);
  } catch (err) {
    console.error('❌ Erreur envoi email :', err.message);
  }
}

async function envoyerStatutValidationSociete(emailSociete, nomSociete, valide, motifRefus) {
  if (!emailSociete) return;

  try {
    await transporter.sendMail({
      from: `"SUPRA DELIVERY" <${process.env.EMAIL_USER}>`,
      to: emailSociete,
      subject: valide
        ? 'Votre compte SUPRA DELIVERY est activé ✅'
        : 'Votre demande de compte SUPRA DELIVERY',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 480px; margin: auto;">
          <div style="background: linear-gradient(135deg, #6A1FB0, #9B5DE5); padding: 24px; border-radius: 12px 12px 0 0; text-align: center;">
            <h1 style="color: white; margin: 0; letter-spacing: 2px;">SUPRA DELIVERY</h1>
          </div>
          <div style="border: 1px solid #eee; border-top: none; padding: 24px; border-radius: 0 0 12px 12px;">
            <p>Bonjour ${nomSociete},</p>
            ${valide
              ? '<p>Votre compte société a été validé par notre équipe. Vous pouvez dès maintenant vous connecter et créer vos demandes de livraison.</p>'
              : `<p>Votre demande de compte société n'a malheureusement pas pu être validée.</p>${motifRefus ? `<p><strong>Motif :</strong> ${motifRefus}</p>` : ''}`
            }
          </div>
        </div>
      `,
    });
    console.log(`📧 Email de statut de validation envoyé à ${emailSociete}`);
  } catch (err) {
    console.error('❌ Erreur envoi email statut société :', err.message);
  }
}

async function envoyerCodeReinitialisation(email, nom, code) {
  if (!email) return;
  try {
    await transporter.sendMail({
      from: `"SUPRA DELIVERY" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: 'Réinitialisation de votre mot de passe SUPRA DELIVERY',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 480px; margin: auto;">
          <div style="background: linear-gradient(135deg, #6A1FB0, #9B5DE5); padding: 24px; border-radius: 12px 12px 0 0; text-align: center;">
            <h1 style="color: white; margin: 0; letter-spacing: 2px;">SUPRA DELIVERY</h1>
          </div>
          <div style="border: 1px solid #eee; border-top: none; padding: 24px; border-radius: 0 0 12px 12px;">
            <p>Bonjour ${nom},</p>
            <p>Voici votre code de réinitialisation de mot de passe (valable 1 heure) :</p>
            <p style="font-size: 28px; font-weight: bold; letter-spacing: 6px; text-align: center; color: #6A1FB0;">${code}</p>
            <p style="font-size: 13px; color: #999;">Si vous n'êtes pas à l'origine de cette demande, ignorez cet email.</p>
          </div>
        </div>
      `,
    });
    console.log(`📧 Code de réinitialisation envoyé à ${email}`);
  } catch (err) {
    console.error('❌ Erreur envoi email réinitialisation :', err.message);
  }
}

module.exports = { envoyerCodeSuivi, envoyerStatutValidationSociete, envoyerCodeReinitialisation };