"""Archiver les sources AL-HASHIM hors du site et sans données d'exploitation.
Python 3.10+ ; seul --chiffrer nécessite pyzipper. Voir README-DEPLOIEMENT.md.
"""
import argparse
import getpass
import hashlib
import os
from pathlib import Path
import re
import zipfile

ROOT = Path(__file__).resolve().parents[1]
NAME = 'AL-HASHIM-MANAGEMENT'
FILES = {
    '.gitignore', '.env.example', '.dockerignore', 'Dockerfile', 'compose.yaml',
    'drizzle.config.ts', 'eslint.config.mjs', 'next.config.ts', 'tsconfig.json',
    'postcss.config.mjs', 'package.json', 'package-lock.json', 'README-DEPLOIEMENT.md',
    'LIRE-EN-PREMIER.txt', 'public/al-hashim-essai.html', 'public/atelier.jpg',
    'database/initial.sql', 'database/role-docker.sql', 'portable/Apache-2.0.txt',
    'outils/archiver.py', 'outils/verifier.mjs', 'outils/configurer.mjs',
}
CODE = {
    'src': {'.ts', '.tsx', '.css', '.svg'},
    'portable': {'.ts', '.tsx', '.mjs'},
    'tests': {'.mjs', '.ts'},
}


def collect():
    names = FILES.copy()
    if (ROOT / 'next-env.d.ts').is_file():
        names.add('next-env.d.ts')
    for folder, extensions in CODE.items():
        for path in (ROOT / folder).rglob('*'):
            key = path.relative_to(ROOT)
            if path.is_symlink():
                raise ValueError(f'Lien symbolique interdit : {key}')
            if not path.is_file() or any(x.startswith('.') for x in key.parts):
                continue
            if path.suffix in extensions:
                names.add(key.as_posix())
    content = {}
    for name in sorted(names):
        path = ROOT / name
        if not re.fullmatch(r'[A-Za-z0-9./_-]+', name) or not path.is_file() or path.resolve() != path:
            raise ValueError(f'Chemin invalide ou fichier manquant : {name}')
        data = path.read_bytes()
        if not data:
            raise ValueError(f'Fichier vide : {name}')
        if name != 'public/atelier.jpg':
            text = data.decode('utf-8')
            # Garde-fous supplémentaires, jamais un substitut à la relecture.
            if re.search(r'-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY---|postgres(?:ql)?://[^\s:]+:[^\s@${]+@|hashPassword\([\'\"]', text):
                raise ValueError(f'Retirer les informations sensibles de {name}')
            if name == '.env.example' and any(v.partition('=')[2].strip() for v in text.splitlines() if v.strip() and not v.strip().startswith('#')):
                raise ValueError('Le modèle .env.example doit rester vide de valeurs.')
        content[name] = data
    content['SHA256SUMS'] = ''.join(
        f'{hashlib.sha256(data).hexdigest()}  {name}\n' for name, data in content.items()
    ).encode('ascii')
    return content


def main():
    parser = argparse.ArgumentParser(description='Création locale du ZIP source AL-HASHIM')
    parser.add_argument('sortie', type=Path, help='Dossier de destination extérieur au projet')
    parser.add_argument('--chiffrer', action='store_true', help='Protéger chaque fichier avec WinZip AES-256')
    args = parser.parse_args()
    parent = args.sortie.resolve()
    if parent.is_relative_to(ROOT):
        parser.error('Choisir un dossier extérieur au projet, jamais public/.')
    os.umask(0o077)
    parent.mkdir(parents=True, exist_ok=True)
    output = parent / (NAME + '.zip')
    if output.exists():
        parser.error('Un ZIP de ce nom existe déjà. Sélectionner un autre dossier.')
    data = collect()
    cls = zipfile.ZipFile
    password = None
    if args.chiffrer:
        try:
            import pyzipper
        except ImportError:
            parser.error('Installez pyzipper 0.4.0 pour le mode chiffré.')
        cls = pyzipper.AESZipFile
        secret = os.environ.get('ALHASHIM_ZIP_PASSWORD')
        if not secret:
            secret = getpass.getpass('Code indépendant pour le ZIP : ')
            if secret != getpass.getpass('Répéter le code : '):
                parser.error('Les codes diffèrent.')
        if len(secret) < 20:
            parser.error('Choisir un code long et aléatoire (20 caractères minimum).')
        password = secret.encode('utf-8')
    with cls(output, 'x', compression=zipfile.ZIP_DEFLATED, compresslevel=8) as archive:
        if password:
            archive.setpassword(password)
            archive.setencryption(pyzipper.WZ_AES, nbits=256)
        for key, raw in data.items():
            archive.writestr(f'{NAME}/{key}', raw)
    with cls(output, 'r') as check:
        if password:
            check.setpassword(password)
        if len(check.infolist()) != len(data):
            raise RuntimeError('Nombre de fichiers incorrect')
        for key, original in data.items():
            target = f'{NAME}/{key}'
            if password and not (check.getinfo(target).flag_bits & 1):
                raise RuntimeError('Un fichier n’est pas chiffré')
            if check.read(target) != original:
                raise RuntimeError(f'Contenu non conforme pour {key}')
    print(f'{output}: {len(data)} fichiers, {output.stat().st_size} octets.')
    print(f'SHA-256 : {hashlib.sha256(output.read_bytes()).hexdigest()}')


if __name__ == '__main__':
    main()
