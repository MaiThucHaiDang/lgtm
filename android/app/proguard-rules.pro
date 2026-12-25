# Đăng nhập Google tìm mấy lớp này lúc chạy nên R8 không được xoá hay đổi tên.
-if class androidx.credentials.CredentialManager
-keep class androidx.credentials.playservices.** { *; }
-keep class com.google.android.libraries.identity.googleid.** { *; }
