# semih-portfolio
Kişisel portfolyo ve blog.

## Blog

Ziyaretçiler blogu `/blog/` adresinden okur. Editoryal görünümde, mevcutsa en yeni vaka incelemesi öne çıkar. Kategoriler **Sohbet**, **Uygulama Notları** ve **Vaka İncelemeleri**. Uygulama Notları için yazı biçimi seçilebilir.

### Yönetim paneli

Yönetici `/admin/` adresinde giriş yapar. Başka yerde hazırladığı metni yapıştırır, kategori seçer, okuma görünümünü önizler ve **Yayımla** ile ekler. Önizleme yazıyı kaydetmez. Yayımlanmış yazıyı düzenleme ekranında güncelleyebilir veya **Yazıyı sil** seçeneğiyle kaldırabilir.

**Görsel ekle**, seçtiğiniz noktaya JPEG, PNG veya WebP ekler. En fazla 20 MiB boyutunda dosya seçilebilir. 4 MiB üzerindeki sabit görseller tarayıcıda küçültülür. Hareketli görseller 4 MiB'a kadar doğrudan yüklenir. İmleç görselin altındaki paragrafta kalır. Blog ziyaretçileri görseli yazı yayımlandıktan sonra görebilir.

Netlify Functions, yönetim isteğinde oturumu ve tek yetkili kullanıcının kimliğini doğrular. Yazılar ve görseller Netlify Blobs içinde tutulur ve blogun okuma API'sinden sunulur. Yazı işlemleri GitHub'a commit göndermez.

### Netlify kurulumu

1. Sitenin Identity ayarlarında **Invite only** kaydı seçip yönetici hesabını davet edin.
2. Identity'deki yönetici kullanıcı kimliğini Netlify Functions için `BLOG_ADMIN_USER_ID` ortam değişkeni olarak tanımlayın. Yönetici kimliği uygulama kodunda saklanmaz.
3. Güncel kodun üretim yayını tamamlandığında davet bağlantısını açın ve yönetici şifresini belirleyin. Sonraki girişler `/admin/` üzerinden yapılır.

[Netlify Identity kurulumu](https://docs.netlify.com/manage/security/secure-access-to-sites/identity/get-started/) · [Davet ve giriş ayarları](https://docs.netlify.com/manage/security/secure-access-to-sites/identity/registration-login/)

### Yerel kontrol

```sh
npm ci
npm run build
npm test
python3 -m http.server 8765 --bind 127.0.0.1 --directory Semih-Portfolio
```

[Örnek yazılarla yerel blog](http://127.0.0.1:8765/blog/?preview=1). Bu statik sunucu sayfa görünümünü gösterir. Yönetici oturumu ve kalıcı yazı işlemleri Netlify Functions ve Identity üzerinden çalışır.
