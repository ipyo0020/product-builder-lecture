export const policies = {
  ko: {
    privacy: [
      ['서비스 이용과 보안', '보안과 요청 제한에 필요한 익명 세션 쿠키는 24시간 동안 유효합니다. Cloudflare Turnstile은 요청을 검증하기 위해 IP 주소와 확인 토큰을 처리합니다. 요청 제한에는 날짜별로 변환한 IP 식별값과 세션별 요청 횟수를 사용합니다. 언어, 복권 설정과 분석 선택은 이 브라우저에 저장합니다.'],
      ['선택적 방문 분석', '동의하면 무작위 브라우저 식별자와 날짜별로 변환한 서버 측 값을 사용해 중복 방문을 제외하며, 방문 건수는 집계로 보관합니다. Google Tag Manager와 Microsoft Clarity가 로드될 수 있으며, 해당 서비스는 방문·상호작용 정보와 쿠키 또는 기기 식별자를 분석에 사용할 수 있습니다. 개인정보 선택에서 동의를 철회하면 새 방문 집계를 중단하고 몽몽이의 방문 식별자를 이 브라우저에서 삭제합니다.'],
      ['꿈 해몽과 행운번호', '해몽을 요청하면 꿈 내용과 선택한 감정을 OpenAI로 전송해 답변을 생성합니다. 몽몽이는 응답 저장을 끈 상태로 요청합니다. OpenAI는 서비스 오용 감시를 위해 기본적으로 로그를 최대 30일 보관할 수 있으며 예외가 적용될 수 있습니다. 꿈 원문·해몽·번호 설명은 적용 중인 보관 설정 또는 별도의 공개 검토에 따라 서비스 내부에 비공개로 저장될 수 있습니다. 입력에 실명, 연락처 또는 민감한 정보를 넣지 마세요.'],
      ['명예의 전당과 개인정보 관리', '발급 번호, 시각, 복권 종류와 회차는 공식 추첨 결과와 비교하고 집계하는 데 사용합니다. 일치한 번호와 회차 및 일치 등수는 꿈 공개 동의와 관계없이 표시될 수 있습니다. 새 꿈의 익명 요약 공개는 별도 동의와 재식별 위험 검토를 거칩니다. 개인정보 선택의 개인정보 관리에서 발급 시 받은 관리 코드로 공개 동의를 철회하거나 해당 개인정보를 삭제할 수 있습니다. 개인과 연결되지 않는 번호 일치 기록과 합계는 남을 수 있습니다.'],
      ['꿈 광장 게시와 삭제', '게시 전 공개에 동의하면 닉네임, 본문, 답글과 첨부 카드가 다른 방문자에게 표시될 수 있습니다. 첨부 이미지 검사에 동의한 경우, 개인정보와 유해 내용을 확인하기 위해 이미지를 OpenAI에 보낼 수 있습니다. 문제 있는 글은 신고할 수 있고 검토가 필요한 게시물은 공개가 보류될 수 있습니다. 신고·스팸 방지에는 세션 기반 식별값을 사용합니다. 작성한 브라우저의 꿈 광장 댓글 관리 또는 게시물의 삭제 메뉴로 글을 내릴 수 있습니다. 삭제 확인 정보는 작성 브라우저에 보관됩니다.'],
      ['Google 광고와 사용자 선택', 'AdSense 승인 후 광고를 표시할 경우 Google 및 제3자 광고 제공업체는 광고 제공·측정과 부정 사용 방지를 위해 IP 주소, 브라우저 또는 기기 식별자, 페이지 방문 및 광고 상호작용 정보를 수집·이용·공유할 수 있습니다. 제공업체는 브라우저에서 쿠키를 설정하거나 읽을 수 있고, 웹 비콘, IP 주소 또는 유사 기술로 정보를 수집할 수 있습니다. 사용자 설정과 동의가 허용하면 이 정보가 맞춤형 광고에도 사용될 수 있습니다. Google 광고 설정은 아래 링크에서 변경할 수 있습니다. 방문 통계 선택은 광고 동의와 별개입니다. 유럽경제지역·영국·스위스 이용자에게 맞춤형 광고를 제공하기 전 Google 인증 동의 관리 플랫폼을 적용합니다.']
    ],
    terms: [
      ['서비스 이용', '몽몽이는 꿈 사전, AI 해몽, 꿈 카드, 행운번호, 공식 추첨 결과와의 비교 및 꿈 광장을 제공합니다. 기능 이용 가능 여부는 보안 확인, 서비스 상태, 외부 데이터 제공 상황에 따라 달라질 수 있습니다.'],
      ['해몽과 복권 정보', '꿈 해몽은 자기 경험을 돌아보기 위한 참고 자료입니다. AI 해석은 오류가 있을 수 있으며 미래 예측, 건강 진단 또는 전문 상담을 제공하지 않습니다. 한국 로또 6/45, Powerball, Mega Millions 행운번호는 오락용으로 당첨 확률을 높이지 않습니다. 명예의 전당은 발급 번호와 공식 추첨 번호의 일치를 기록합니다. 복권 구매, 실제 당첨, 당첨금 수령을 확인하지 않으며 사이트에서 티켓을 판매하거나 베팅을 받지 않습니다.'],
      ['꿈 광장과 공유 콘텐츠', '공개할 권한이 있는 내용만 게시하고 자신이나 타인의 개인정보, 위협·괴롭힘, 불법 콘텐츠 및 스팸을 게시하지 마세요. 공개에 동의한 게시물과 첨부는 방문자에게 표시될 수 있습니다. 정책에 어긋나거나 공개 위험이 있는 내용은 게시를 보류하거나 공개를 중단할 수 있습니다. 글의 신고 메뉴로 문제를 알리고 작성한 브라우저의 삭제 메뉴로 본인 게시물을 삭제할 수 있습니다.'],
      ['개인정보 관리', '꿈 자료 삭제와 명예의 전당 공개 동의 철회 방법은 개인정보처리방침에서 확인할 수 있습니다. 공개 게시물은 공유되거나 다른 사람이 사본을 보관했을 수 있습니다.']
    ],
    contact: [
      ['꿈 광장 신고 및 삭제', '다른 사람의 글에 노출된 개인정보, 유해 콘텐츠 또는 스팸은 해당 글의 신고 메뉴를 사용해 알려주세요. 본인 글은 작성한 브라우저에서 글의 삭제 메뉴 또는 이 기기에서 작성한 댓글 관리를 이용하세요.'],
      ['꿈 해몽 자료와 공개 동의', '개인정보 선택에서 개인정보 관리를 열고 발급 시 받은 관리 코드로 공개 동의를 철회하거나 해당 개인정보를 삭제할 수 있습니다. 공개 댓글에 관리 코드나 꿈 원문을 남기지 마세요.']
    ]
  },
  en: {
    privacy: [
      ['Service access and security', 'A required anonymous session cookie supports security and rate limits and lasts 24 hours. Cloudflare Turnstile processes your IP address and a verification token to check requests. We use a date-specific derived IP identifier and per-session request counts for rate limiting. This browser stores your language, lottery preferences and analytics choice.'],
      ['Optional visit analytics', 'If you opt in, we use a random browser identifier and a date-specific server-side value to deduplicate visits and retain aggregate counts. Google Tag Manager and Microsoft Clarity may load. These services may use visit and interaction information, cookies or device identifiers for analytics. Withdrawing consent in Privacy choices stops new visit counting and removes Mongmong’s visit identifier from this browser.'],
      ['Dream readings and lucky numbers', 'When you request a reading, we send the dream and selected emotions to OpenAI to generate a reply. We request that response storage be disabled. OpenAI may retain abuse-monitoring logs for up to 30 days by default, subject to exceptions. Dream text, readings and number explanations may be stored privately under the service’s retention settings or for a separate publication review. Leave out real names, contact details and sensitive information.'],
      ['Hall of Fame and privacy management', 'Issued numbers, time, game and draw are used to compare against official results and produce counts. Matched numbers, draw and match tier may be shown independently of consent to publish a dream. New anonymous summaries require separate consent and a review of reidentification risk. Use your issuance management code in Privacy choices under Privacy management to withdraw publication consent or delete the associated personal data. Number matches and totals that cannot be linked to you may be retained.'],
      ['Dream Square publication and deletion', 'If you agree to public posting, other visitors may see your nickname, text, replies and attached card. If you consent to the attachment check, we may send the image to OpenAI to check for personal information and harmful content. Visitors can report posts and posts that require review may be held from public view. We use session-based identifiers for reporting and spam prevention. Remove your post with its Delete control or Manage comments from this device in the browser you used to post. Deletion credentials are kept in that browser.'],
      ['Google advertising and user choices', 'If we display ads after AdSense approval, Google and third-party advertising providers may collect, use and share IP addresses, browser or device identifiers, page visits and ad interactions for ad delivery, measurement and fraud prevention. They may set or read browser cookies and use web beacons, IP addresses or similar technologies to collect information. Where settings and consent allow, this information may also be used for personalized ads. You can change your Google advertising preferences using the link below. Optional analytics choices are separate from advertising consent. We will implement a Google-certified consent management platform before serving personalized ads to users in the EEA, UK or Switzerland.']
    ],
    terms: [
      ['Using the service', 'Mongmong provides a dream dictionary, AI readings, dream cards, lucky numbers, comparisons with official draws and Dream Square. Feature availability may depend on security checks, service status and external data sources.'],
      ['Dream readings and lottery information', 'Dream readings are prompts for reflecting on personal experiences. AI readings may contain errors and provide no predictions, health diagnoses or professional advice. Korea Lotto 6/45, Powerball and Mega Millions lucky numbers are for entertainment and do not improve the odds of winning. The Hall of Fame records matches between issued numbers and official draw numbers. It does not verify ticket purchases, actual wins or prize collection. This site does not sell tickets or accept bets.'],
      ['Dream Square and shared content', 'Post only material you have the right to share. Keep your own and others’ personal information, threats, harassment, illegal content and spam out of your posts. Posts and attachments you agree to publish may be visible to visitors. Content that breaks these rules or presents a publication risk may be held or removed from view. Report a concern using the post’s report control and remove your own post using the delete control in the browser you used to post.'],
      ['Privacy management', 'See the Privacy Policy for information about deleting dream material and withdrawing Hall of Fame publication consent. Public posts may have been shared or copied by other people.']
    ],
    contact: [
      ['Dream Square reports and removal', 'Use the report control on a post to flag personal information, harmful content or spam. To remove your own post, use its Delete control or Manage comments from this device in the browser you used to post.'],
      ['Dream reading data and publication consent', 'Open Privacy management from Privacy choices and use your issuance management code to withdraw publication consent or delete the associated personal data. Keep the code and original dream text out of public comments.']
    ]
  }
};
