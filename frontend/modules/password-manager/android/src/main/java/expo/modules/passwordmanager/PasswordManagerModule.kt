package expo.modules.passwordmanager

import androidx.credentials.CreatePasswordRequest
import androidx.credentials.CredentialManager
import androidx.credentials.GetCredentialRequest
import androidx.credentials.GetPasswordOption
import androidx.credentials.PasswordCredential
import androidx.credentials.exceptions.CreateCredentialException
import androidx.credentials.exceptions.GetCredentialException
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

// Android's own sheets for saved passwords (Credential Manager). The passwords are kept by the phone's password
// manager, not by the app. Nothing saved, no password manager or a closed sheet is a normal answer, not an error.
class PasswordManagerModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("PasswordManager")

    AsyncFunction("get") Coroutine { ->
      val activity = appContext.throwingActivity
      try {
        val request = GetCredentialRequest(listOf(GetPasswordOption()))
        val credential = CredentialManager.create(activity).getCredential(activity, request).credential
        (credential as? PasswordCredential)?.let { mapOf("email" to it.id, "password" to it.password) }
      } catch (error: GetCredentialException) {
        null
      }
    }

    AsyncFunction("save") Coroutine { email: String, password: String ->
      val activity = appContext.throwingActivity
      try {
        CredentialManager.create(activity).createCredential(activity, CreatePasswordRequest(email, password))
        true
      } catch (error: CreateCredentialException) {
        false
      }
    }
  }
}
